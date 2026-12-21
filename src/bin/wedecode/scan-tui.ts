import process from "node:process";
import colors from "picocolors";

export interface ScanTuiColumn {
  name: string;
  value: string;
}

type Row = Record<string, any>;

const ESC = "\x1b[";
const ALT_ON = ESC + "?1049h";
const ALT_OFF = ESC + "?1049l";
const CURSOR_HIDE = ESC + "?25l";
const CURSOR_SHOW = ESC + "?25h";
const SYNC_ON = ESC + "?2026h";
const SYNC_OFF = ESC + "?2026l";

const WIDE_CHAR = /[\u1100-\u115f\u2e80-\ua4cf\uac00-\ud7a3\uf900-\ufaff\ufe30-\ufe4f\uff00-\uff60\uffe0-\uffe6]/;

function displayWidth(text: string): number {
  let width = 0;
  for (const ch of String(text ?? "")) width += WIDE_CHAR.test(ch) ? 2 : 1;
  return width;
}

function truncateDisplay(text: string, maxWidth: number): string {
  const value = String(text ?? "").replace(/\s+/g, " ");
  if (displayWidth(value) <= maxWidth) return value;
  let out = "";
  let used = 0;
  for (const ch of value) {
    const w = WIDE_CHAR.test(ch) ? 2 : 1;
    if (used + w > maxWidth - 1) break;
    out += ch;
    used += w;
  }
  return out + "…";
}

function padDisplay(text: string, width: number): string {
  const value = truncateDisplay(text, width);
  return value + " ".repeat(Math.max(0, width - displayWidth(value)));
}

function getPageSize(totalRows: number): number {
  const rows = process.stdout.rows || 30;
  return Math.max(3, Math.min(Math.max(totalRows, 1), rows - 10));
}

/**
 * 全屏 TUI 选包界面：
 * - 放在备用屏幕里，整帧一次写入，不逐行清屏，不会像 inquirer 表格那样闪
 * - 加载阶段就进入 raw mode，方向键被忽略，不会在加载完瞬间补发一堆重绘
 * - 返回选中的行下标；按 q / Esc / Ctrl+C 返回 -1
 */
export async function runScanTui(columns: ScanTuiColumn[], loadRows: () => Promise<Row[]>): Promise<number> {
  const stdin = process.stdin;
  const stdout = process.stdout;
  let rows: Row[] = [];
  let pointer = 0;
  let ready = false;
  let finished = false;
  let resolveResult: (index: number) => void;
  const resultPromise = new Promise<number>((resolve) => { resolveResult = resolve; });

  const getWidth = () => Math.max(50, (stdout.columns || 100) - 1);
  const separator = () => colors.dim("  " + "─".repeat(Math.max(10, getWidth() - 2)));
  const stripAnsi = (value: string) => value.replace(/\x1b\[[0-9;?]*[A-Za-z]/g, "");
  const writeFrame = (lines: string[]) => {
    const maxWidth = getWidth() - 1;
    // 每行都补满到终端宽度，覆盖上一帧残留内容（尤其是最后一页行数变少时）
    const fitted = lines.map(line => {
      const visibleWidth = displayWidth(stripAnsi(line));
      return visibleWidth >= maxWidth ? line : line + " ".repeat(maxWidth - visibleWidth);
    });
    stdout.write(SYNC_ON + ESC + "H" + fitted.join("\n") + "\n" + ESC + "0J" + SYNC_OFF);
  };
  const columnWidths = () => {
    const sepLen = 2 * Math.max(0, columns.length - 1);
    const available = Math.max(24, getWidth() - 6 - sepLen);
    if (columns.length === 3) {
      const w0 = Math.max(14, Math.floor(available * 0.34));
      const w1 = Math.max(16, Math.floor(available * 0.22));
      const w2 = Math.max(10, available - w0 - w1);
      return [w0, w1, w2];
    }
    const each = Math.max(8, Math.floor(available / columns.length));
    return columns.map(() => each);
  };
  const renderLoading = () => {
    writeFrame([
      "",
      "  " + colors.bold("wedecode") + colors.dim(" · 选择小程序包"),
      separator(),
      "",
      "  " + colors.cyan("正在读取小程序信息..."),
      colors.dim("  只读本地微信缓存，不会上传任何内容"),
      "",
    ]);
  };
  const renderTable = () => {
    const width = getWidth();
    const widths = columnWidths();
    const pageSize = getPageSize(rows.length);
    const totalPages = Math.max(1, Math.ceil(rows.length / pageSize));
    const page = Math.min(totalPages - 1, Math.floor(pointer / pageSize));
    const first = page * pageSize;
    const last = Math.min(rows.length, first + pageSize);
    const indexWidth = String(rows.length).length;
    const prefixWidth = 2 + indexWidth + 1;
    const lines: string[] = [
      "",
      "  " + colors.bold("wedecode") + colors.dim(" · 选择小程序包"),
      separator(),
      colors.dim("  " + " ".repeat(indexWidth + 1) + columns.map((c, i) => padDisplay(c.name, widths[i])).join("  ") + "  "),
    ];
    for (let i = first; i < last; i++) {
      const row = rows[i];
      const selected = i === pointer;
      const cells = columns.map((col, ci) => padDisplay(row[col.value] == null ? "" : String(row[col.value]), widths[ci])).join("  ");
      let line = "  " + " ".repeat(indexWidth + 1) + cells;
      line = line.slice(0, Math.max(0, width - 1));
      if (displayWidth(line) < width - 1) line += " ".repeat(width - 1 - displayWidth(line));
      // 用 pointer 标出选中行，并加反显
      const marker = selected ? "❯ " : "  ";
      const idx = String(i + 1).padStart(indexWidth, " ");
      line = marker + idx + " " + line.slice(prefixWidth);
      lines.push(selected ? colors.bgCyan(colors.black(line)) : line);
    }
    lines.push("");
    lines.push(
      "  " + colors.dim(`共 ${rows.length} 个包 · ${pointer + 1}/${rows.length} · 第 ${page + 1}/${totalPages} 页`)
    );
    lines.push(colors.dim("  ↑/↓ 或 j/k 移动 · PgUp/PgDn 翻页 · Home/End 首尾 · Enter 开始 · q 退出"));
    writeFrame(lines);
  };

  const cleanup = () => {
    if (finished) return;
    finished = true;
    stdin.off("data", onData);
    stdout.off("resize", onResize);
    try { stdin.setRawMode(false); } catch (e) {}
    stdin.pause();
    stdout.write(CURSOR_SHOW + ALT_OFF);
  };
  const finish = (index: number) => {
    cleanup();
    resolveResult(index);
  };
  const onResize = () => {
    stdout.write(ESC + "2J" + ESC + "H");
    if (ready) renderTable();
    else renderLoading();
  };
  const onData = (chunk: Buffer) => {
    const s = chunk.toString("utf8");
    if (!ready) {
      if (s === "\x03") finish(-1);
      return;
    }
    if (s === "\x03" || s === "q" || s === "Q" || s === "\x1b") return finish(-1);
    if (s === "\r" || s === "\n") return finish(pointer);
    const pageSize = getPageSize(rows.length);
    if (s.includes(ESC + "A") || s === "k") pointer = Math.max(0, pointer - 1);
    else if (s.includes(ESC + "B") || s === "j") pointer = Math.min(rows.length - 1, pointer + 1);
    else if (s.includes(ESC + "5~")) pointer = Math.max(0, pointer - pageSize);
    else if (s.includes(ESC + "6~")) pointer = Math.min(rows.length - 1, pointer + pageSize);
    else if (s.includes(ESC + "H") || s.includes(ESC + "1~") || s === "g") pointer = 0;
    else if (s.includes(ESC + "F") || s.includes(ESC + "4~") || s === "G") pointer = rows.length - 1;
    else return;
    renderTable();
  };

  stdout.write(ALT_ON + CURSOR_HIDE + ESC + "2J" + ESC + "H");
  stdin.setRawMode(true);
  stdin.resume();
  stdin.on("data", onData);
  stdout.on("resize", onResize);
  renderLoading();

  try {
    rows = await loadRows();
  } catch (e) {
    cleanup();
    throw e;
  }
  if (finished) return resultPromise;
  if (!rows.length) {
    finish(-1);
    return resultPromise;
  }
  ready = true;
  pointer = 0;
  renderTable();
  return resultPromise;
}
