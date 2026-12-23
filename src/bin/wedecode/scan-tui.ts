import process from "node:process";
import { setAppAlias } from "@/bin/wedecode/app-names";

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
const COLOR = !process.env.NO_COLOR;

const ansi = (open: string, close: string) => (text: string) => COLOR ? open + text + close : text;
const bold = ansi(ESC + "1m", ESC + "22m");
const accent = ansi(ESC + "38;5;208m", ESC + "39m");   // 暖橙
const gold = ansi(ESC + "38;5;220m", ESC + "39m");      // 琥珀黄
const muted = ansi(ESC + "38;5;245m", ESC + "39m");     // 暖灰
const headerColor = ansi(ESC + "38;5;250m", ESC + "39m");
const sepColor = ansi(ESC + "38;5;238m", ESC + "39m");
const selectedStyle = ansi(ESC + "48;5;214m" + ESC + "38;5;232m" + ESC + "1m", ESC + "0m"); // 琥珀底深色字

const WIDE_CHAR = /[\u1100-\u115f\u2e80-\ua4cf\uac00-\ud7a3\uf900-\ufaff\ufe30-\ufe4f\uff00-\uff60\uffe0-\uffe6]/;

function displayWidth(text: string): number {
  let width = 0;
  for (const ch of String(text == null ? "" : text)) width += WIDE_CHAR.test(ch) ? 2 : 1;
  return width;
}

function stripAnsi(value: string): string {
  return value.replace(/\x1b\[[0-9;?]*[A-Za-z]/g, "");
}

function truncateDisplay(text: string, maxWidth: number): string {
  const value = String(text == null ? "" : text).replace(/\s+/g, " ");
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
  return Math.max(3, Math.min(Math.max(totalRows, 1), rows - 11));
}

export async function runScanTui(columns: ScanTuiColumn[], loadRows: () => Promise<Row[]>): Promise<number> {
  const stdin = process.stdin;
  const stdout = process.stdout;
  let rows: Row[] = [];
  let filtered: Array<{ row: Row; sourceIndex: number }> = [];
  let pointer = 0;
  let query = "";
  let searchMode = false;
  let renameMode = false;
  let renameInput = "";
  let ready = false;
  let finished = false;
  let resolveResult: (index: number) => void;
  const resultPromise = new Promise<number>((resolve) => { resolveResult = resolve; });

  const getWidth = () => Math.max(52, (stdout.columns || 100) - 1);
  const separator = () => sepColor("  " + "─".repeat(Math.max(10, getWidth() - 2)));
  const writeFrame = (lines: string[]) => {
    const maxWidth = getWidth() - 1;
    const fitted = lines.map(line => {
      const w = displayWidth(stripAnsi(line));
      return w >= maxWidth ? line : line + " ".repeat(maxWidth - w);
    });
    stdout.write(SYNC_ON + ESC + "H" + fitted.join("\n") + "\n" + ESC + "0J" + SYNC_OFF);
  };
  const columnWidths = () => {
    const sepLen = 2 * Math.max(0, columns.length - 1);
    const available = Math.max(24, getWidth() - 7 - sepLen);
    if (columns.length === 3) {
      const w0 = Math.max(14, Math.floor(available * 0.4));
      const w1 = Math.max(16, Math.floor(available * 0.22));
      const w2 = Math.max(12, available - w0 - w1);
      return [w0, w1, w2];
    }
    const each = Math.max(8, Math.floor(available / columns.length));
    return columns.map(() => each);
  };

  const applyFilter = () => {
    const q = query.trim().toLowerCase();
    if (!q) {
      filtered = rows.map((row, sourceIndex) => ({ row, sourceIndex }));
    } else {
      filtered = [];
      rows.forEach((row, sourceIndex) => {
        const hay = columns.map(c => String(row[c.value] == null ? "" : row[c.value])).join(" ")
          + " " + String(row.storagePath || "") + " " + String(row.mainPackagePath || "");
        if (hay.toLowerCase().includes(q)) filtered.push({ row, sourceIndex });
      });
    }
    pointer = Math.max(0, Math.min(pointer, filtered.length - 1));
  };

  const titleLine = (rightText: string) => {
    const left = "  " + accent(bold("wedecode")) + muted(" · 选择小程序包");
    const right = muted(rightText);
    const gap = Math.max(2, getWidth() - displayWidth(stripAnsi(left)) - displayWidth(stripAnsi(right)) - 1);
    return left + " ".repeat(gap) + right;
  };

  const renderLoading = () => {
    writeFrame([
      "",
      titleLine(""),
      separator(),
      "",
      "  " + accent("正在读取小程序信息..."),
      muted("  只读本地微信缓存，不会上传任何内容 · Ctrl+C 取消"),
      "",
    ]);
  };

  const renderTable = () => {
    applyFilter();
    const width = getWidth();
    const widths = columnWidths();
    const total = filtered.length;
    const pageSize = getPageSize(Math.max(total, 1));
    const totalPages = Math.max(1, Math.ceil(total / pageSize));
    const page = total ? Math.min(totalPages - 1, Math.floor(pointer / pageSize)) : 0;
    const first = page * pageSize;
    const last = Math.min(total, first + pageSize);
    const indexWidth = Math.max(2, String(rows.length).length);
    const summary = "共 " + rows.length + " 个包 · 第 " + (page + 1) + "/" + totalPages + " 页";

    const lines: string[] = [
      "",
      titleLine(summary),
      separator(),
      headerColor("    " + " ".repeat(indexWidth) + "  " + columns.map((c, i) => padDisplay(c.name, widths[i])).join("  ")),
    ];

    for (let i = first; i < last; i++) {
      const item = filtered[i];
      const selected = i === pointer;
      const cells = columns.map((col, ci) => padDisplay(item.row[col.value] == null ? "" : String(item.row[col.value]), widths[ci])).join("  ");
      const marker = selected ? "❯ " : "  ";
      const idx = String(item.sourceIndex + 1).padStart(indexWidth, " ");
      let line = marker + idx + "  " + cells;
      const plainWidth = displayWidth(line);
      if (plainWidth < width - 1) line += " ".repeat(width - 1 - plainWidth);
      lines.push(selected ? selectedStyle(line) : line);
    }

    lines.push(separator());
    const current = total ? filtered[pointer] : null;
    if (current) {
      const detailPath = String(current.row.storagePath || current.row.mainPackagePath || "");
      lines.push(muted("  路径  ") + truncateDisplay(detailPath, Math.max(10, width - 10)));
    } else {
      lines.push(muted("  没有匹配的小程序包"));
    }

    if (renameMode) {
      const currentName = current ? String(current.row.appName || "") : "";
      lines.push(accent("  重命名: ") + renameInput + accent("▌") + muted("   " + currentName + " → 新名称 · Enter 保存 · Esc 取消"));
    } else if (searchMode) {
      lines.push(accent("  搜索: ") + query + accent("▌") + muted("   Enter 确认 · Esc 清除 · Backspace 删除"));
    } else if (query.trim()) {
      lines.push(gold("  筛选: " + query + " ") + muted(" 匹配 " + filtered.length + "/" + rows.length + " 个 · 按 / 修改 · Esc 清除"));
    } else {
      lines.push(muted("  按 / 输入名称、APPID 或路径进行搜索"));
    }

    lines.push(
      "  " + accent("↑/↓") + muted(" 选择   ") +
      accent("←/→") + muted(" 翻页   ") +
      accent("/") + muted(" 搜索   ") +
      accent("r") + muted(" 重命名   ") +
      accent("Enter") + muted(" 开始反编译   ") +
      accent("q") + muted(" 退出")
    );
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
  const flipPage = (delta: number) => {
    applyFilter();
    const total = filtered.length;
    if (!total) return;
    const pageSize = getPageSize(total);
    const totalPages = Math.max(1, Math.ceil(total / pageSize));
    const page = Math.floor(pointer / pageSize);
    const nextPage = Math.max(0, Math.min(totalPages - 1, page + delta));
    pointer = Math.max(0, Math.min(total - 1, nextPage * pageSize));
    renderTable();
  };
  const handleSearchInput = (s: string) => {
    if (s === "\x03") return finish(-1);
    if (s === "\r" || s === "\n") {
      searchMode = false;
      renderTable();
      return;
    }
    if (s === "\x1b") {
      searchMode = false;
      query = "";
      pointer = 0;
      renderTable();
      return;
    }
    if (s === "\x7f" || s === "\b") {
      query = query.slice(0, -1);
      pointer = 0;
      renderTable();
      return;
    }
    if (s.startsWith("\x1b")) return;
    let appended = "";
    for (const ch of s) {
      const code = ch.codePointAt(0);
      if (code >= 32 && code !== 127) appended += ch;
    }
    if (!appended) return;
    query += appended;
    pointer = 0;
    renderTable();
  };

  const handleRenameInput = (s: string) => {
    if (s === "\x03") return finish(-1);
    if (s === "\r" || s === "\n") {
      const name = renameInput.trim();
      if (name && filtered.length) {
        const row = filtered[pointer].row;
        if (row.appId) setAppAlias(String(row.appId), name);
        row.appName = name;
      }
      renameMode = false;
      renameInput = "";
      renderTable();
      return;
    }
    if (s === "\x1b") {
      renameMode = false;
      renameInput = "";
      renderTable();
      return;
    }
    if (s === "\x7f" || s === "\b") {
      renameInput = renameInput.slice(0, -1);
      renderTable();
      return;
    }
    if (s.startsWith("\x1b")) return;
    let appended = "";
    for (const ch of s) {
      const code = ch.codePointAt(0);
      if (code >= 32 && code !== 127) appended += ch;
    }
    if (!appended) return;
    renameInput += appended;
    renderTable();
  };

  const onData = (chunk: Buffer) => {
    const s = chunk.toString("utf8");
    if (!ready) {
      if (s === "\x03") finish(-1);
      return;
    }
    if (renameMode) {
      handleRenameInput(s);
      return;
    }
    if (searchMode) {
      handleSearchInput(s);
      return;
    }
    if (s === "\x03" || s === "q" || s === "Q") return finish(-1);
    if (s === "\x1b") {
      if (query) {
        query = "";
        pointer = 0;
        renderTable();
        return;
      }
      return finish(-1);
    }
    if (s === "\r" || s === "\n") {
      applyFilter();
      if (!filtered.length) return;
      return finish(filtered[pointer].sourceIndex);
    }
    if (s === "/") {
      searchMode = true;
      query = "";
      pointer = 0;
      renderTable();
      return;
    }
    if (s === "r" || s === "R") {
      applyFilter();
      if (filtered.length) {
        renameMode = true;
        renameInput = "";
        renderTable();
      }
      return;
    }
    if (s.includes(ESC + "A") || s === "k") {
      applyFilter();
      if (filtered.length) pointer = (pointer - 1 + filtered.length) % filtered.length;
      renderTable();
      return;
    }
    if (s.includes(ESC + "B") || s === "j") {
      applyFilter();
      if (filtered.length) pointer = (pointer + 1) % filtered.length;
      renderTable();
      return;
    }
    if (s.includes(ESC + "D") || s === "h") return flipPage(-1);
    if (s.includes(ESC + "C") || s === "l") return flipPage(1);
    if (s.includes(ESC + "5~")) return flipPage(-1);
    if (s.includes(ESC + "6~")) return flipPage(1);
    if (s.includes(ESC + "H") || s.includes(ESC + "1~") || s === "g") {
      applyFilter();
      if (filtered.length) { pointer = 0; renderTable(); }
      return;
    }
    if (s.includes(ESC + "F") || s.includes(ESC + "4~") || s === "G") {
      applyFilter();
      if (filtered.length) { pointer = filtered.length - 1; renderTable(); }
      return;
    }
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
  applyFilter();
  renderTable();
  return resultPromise;
}
