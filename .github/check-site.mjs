// 静的サイトの確認。JavaScript の書き間違いと、ページやCSSの参照切れを探す。
// 同じ内容を、サイトだけのリポジトリごとに置いている。
// ページ内の場所（#〜）を JavaScript が作るサイトでは --files-only を付け、ファイルの有無だけを確かめる。
import { spawnSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, extname, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const filesOnly = process.argv.includes("--files-only");

function listFiles(folder) {
  return readdirSync(folder, { withFileTypes: true }).flatMap(entry => {
    if (entry.name.startsWith(".") || entry.name === "node_modules") return [];
    const path = join(folder, entry.name);
    return entry.isDirectory() ? listFiles(path) : [path];
  });
}

const files = listFiles(root);
const ofType = (...types) => files.filter(file => types.includes(extname(file)));
const read = file => readFileSync(file, "utf8");
const withoutComments = html => html.replace(/<!--[\s\S]*?-->/g, "");
const idsOf = file => new Set([...withoutComments(read(file)).matchAll(/\sid\s*=\s*["']([^"']+)["']/g)].map(match => match[1]));

function syntaxErrors() {
  return ofType(".js", ".mjs", ".cjs").flatMap(file => {
    const { status, stderr } = spawnSync(process.execPath, ["--check", file], { encoding: "utf8" });
    return status === 0 ? [] : [stderr.trim()];
  });
}

function references() {
  const html = ofType(".html").flatMap(file =>
    [...withoutComments(read(file)).matchAll(/\s(?:src|href|poster)\s*=\s*["']([^"']+)["']/g)].map(match => [file, match[1]]));
  const css = ofType(".css").flatMap(file =>
    [...read(file).matchAll(/(?:url\(\s*|@import\s+)["']?([^"')\s]+)/g)].map(match => [file, match[1]]));
  return [...html, ...css].filter(([, target]) => !/^([a-z][a-z\d+.-]*:|\/\/)/i.test(target));
}

function isBroken([file, target]) {
  const [address, fragment] = target.replaceAll("&amp;", "&").split("#");
  const path = decodeURIComponent(address.split("?")[0]);
  let found = path ? resolve(dirname(file), path) : file;
  // 学習ライブラリの中でだけつながるリンクは、このリポジトリからは確かめられない。
  if (!(found + sep).startsWith(root)) return false;
  if (existsSync(found) && statSync(found).isDirectory()) found = join(found, "index.html");
  if (!existsSync(found)) return true;
  return !filesOnly && Boolean(fragment) && extname(found) === ".html" && !idsOf(found).has(decodeURIComponent(fragment));
}

const pages = ofType(".html");
const links = references();
const errors = [
  ...(pages.length ? [] : ["HTML のページが見つかりません"]),
  ...syntaxErrors(),
  ...links.filter(isBroken).map(([file, target]) => `参照切れ: ${relative(root, file)} → ${target}`),
];
if (errors.length) {
  console.error(errors.join("\n"));
  process.exitCode = 1;
} else {
  console.log(`${pages.length}ページ、${links.length}件の参照、${ofType(".js", ".mjs", ".cjs").length}個の JavaScript に問題はありません。`);
}
