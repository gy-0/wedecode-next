import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync, spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const pkg = JSON.parse(fs.readFileSync(path.join(root, "package.json"), "utf8"));
const dist = path.join(root, "dist", "decompilation-controller.js");
const cli = path.join(root, "dist", "wedecode.js");

function buildWxapkg(files) {
  const entries = files.map((f) => ({ name: f.name, data: Buffer.from(f.data) }));
  const entriesLen = entries.reduce((n, f) => n + 4 + Buffer.byteLength(f.name) + 4 + 4, 0);
  const indexInfoLength = 18 + entriesLen;
  const header = Buffer.alloc(18);
  header.writeUInt8(0xbe, 0);
  header.writeUInt32BE(entriesLen, 5);
  header.writeUInt8(0xed, 13);
  header.writeUInt32BE(entries.length, 14);
  let off = indexInfoLength;
  const idxParts = [];
  for (const f of entries) {
    const name = Buffer.from(f.name);
    const b = Buffer.alloc(4 + name.length + 8);
    b.writeUInt32BE(name.length, 0);
    name.copy(b, 4);
    b.writeUInt32BE(off, 4 + name.length);
    b.writeUInt32BE(f.data.length, 8 + name.length);
    idxParts.push(b);
    off += f.data.length;
  }
  return Buffer.concat([header, ...idxParts, ...entries.map((f) => f.data)]);
}

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "wedecode-test-"));
try {
  // 1. CLI version
  const ver = execFileSync(process.execPath, [cli, "--version"], { cwd: root, encoding: "utf8" }).trim();
  assert.equal(ver, pkg.version, "CLI --version should match package.json");

  const mod = await import(dist + "?t=" + Date.now());
  const { W: WxAppInfoUtils, l: looksLikeMainPackage } = mod;

  // 2. Synthetic main package with generic global title -> entry page title fallback
  const appId = "wx1234567890abcdef";
  const appConfig = {
    entryPagePath: "pages/home/index",
    pages: ["pages/home/index"],
    global: { window: { navigationBarTitleText: "WeChat" } },
    page: { "pages/home/index.html": { window: { navigationBarTitleText: "DemoMiniApp" } } },
  };
  const mainBuf = buildWxapkg([
    { name: "/app-config.json", data: JSON.stringify(appConfig) },
    { name: "/app-service.js", data: "Page({});" },
    { name: "/page-frame.js", data: "// frame" },
  ]);
  const subBuf = buildWxapkg([{ name: "/pages/sub/index.js", data: "Component({});" }]);

  assert.equal(typeof looksLikeMainPackage, "function", "looksLikeMainPackage should be exported");
  assert.equal(looksLikeMainPackage(path.join(tmp, "missing.wxapkg")), false);

  const pkgDir = path.join(tmp, "packages", appId, "100");
  fs.mkdirSync(path.join(pkgDir, "nested"), { recursive: true });
  fs.writeFileSync(path.join(pkgDir, "__APP__.wxapkg"), mainBuf);
  fs.writeFileSync(path.join(pkgDir, "_empty_.wxapkg"), Buffer.alloc(0));
  fs.writeFileSync(path.join(pkgDir, "nested", "_sub_.wxapkg"), subBuf);

  assert.equal(looksLikeMainPackage(path.join(pkgDir, "__APP__.wxapkg")), true);
  assert.equal(looksLikeMainPackage(path.join(pkgDir, "nested", "_sub_.wxapkg")), false);

  const info = await WxAppInfoUtils.getWxAppInfo(appId, {
    packagePath: path.join(pkgDir, "__APP__.wxapkg"),
    silent: true,
    useRemote: false,
  });
  assert.equal(info.nickname, "DemoMiniApp", "should read title from app-config.json");

  // 3. CLI directory mode: skip empty package and pick nested subpackage
  const outDir = path.join(tmp, "out");
  const run = spawnSync(process.execPath, [cli, pkgDir, "-o", outDir, "--unpack-only", "--clear"], {
    cwd: root, input: "\n\n", encoding: "utf8", timeout: 60000,
  });
  assert.equal(run.status, 0, "CLI should exit 0: " + (run.stderr || "").slice(-500));
  assert.match(run.stdout + run.stderr, /解包流程结束/, "CLI should finish unpacking");
  const outFiles = [];
  const walk = (d) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); e.isDirectory() ? walk(p) : outFiles.push(p); } };
  walk(outDir);
  assert.ok(outFiles.length >= 2, "should output files");
  assert.ok(fs.existsSync(path.join(outDir, "app-config.json")), "main package should be unpacked");

  console.log("ALL TESTS PASSED (" + pkg.version + ")");
} finally {
  fs.rmSync(tmp, { recursive: true, force: true });
}
