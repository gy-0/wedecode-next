import fs from "node:fs";
import os from "node:os";
import path from "node:path";

function getNamesFilePath(): string {
  return path.join(os.homedir(), ".wedecode-names.json");
}

function readAliases(): Record<string, string> {
  try {
    const data = JSON.parse(fs.readFileSync(getNamesFilePath(), "utf8"));
    return data && typeof data === "object" ? data : {};
  } catch (e) {
    return {};
  }
}

export function getAppAlias(appid: string): string | null {
  if (!appid) return null;
  const value = readAliases()[appid];
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

export function setAppAlias(appid: string, name: string): void {
  if (!appid || !name.trim()) return;
  const aliases = readAliases();
  aliases[appid] = name.trim();
  try {
    fs.writeFileSync(getNamesFilePath(), JSON.stringify(aliases, null, 2));
  } catch (e) {
    // 写入失败时不影响当前会话继续使用
  }
}

export function getAppNamesFilePath(): string {
  return getNamesFilePath();
}
