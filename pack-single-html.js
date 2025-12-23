#!/usr/bin/env node
/**
 * AB 工具箱 - 单文件打包脚本（Node.js 版，可扩展）
 *
 * 解决你原 Python 版“功能丢失”的核心问题：
 * - 绝不对 JS/CSS 做 HTML 转义（会破坏代码）
 * - 自动从 index.html 解析并内联 <link rel="stylesheet"> 与 <script src>（按出现顺序）
 * - 兼容后续拓展：可选 pack.manifest.json 覆盖/强制顺序/排除/额外注入
 * - 处理内联脚本中的 </script>（避免提前闭合 script 标签）
 *
 * 用法：
 *   node pack-single-html.js
 *   node pack-single-html.js --in index.html --out ab-toolbox-complete.html
 *   node pack-single-html.js --manifest pack.manifest.json
 */

const fs = require("fs");
const path = require("path");

function readText(p) {
  return fs.readFileSync(p, "utf8");
}
function writeText(p, s) {
  fs.writeFileSync(p, s, "utf8");
}
function nowStr() {
  const d = new Date();
  const pad = (x) => String(x).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}
function isRemoteUrl(u) {
  return /^https?:\/\//i.test(u) || /^\/\//.test(u);
}
function safeInlineScript(js) {
  // 防止出现 </script> 提前闭合
  return js.replace(/<\/script>/gi, "<\\/script>");
}

function parseArgs(argv) {
  const args = { root: process.cwd(), in: null, out: null, manifest: null, noStrict: false };
  for (let i = 2; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--root") args.root = argv[++i];
    else if (a === "--in") args.in = argv[++i];
    else if (a === "--out") args.out = argv[++i];
    else if (a === "--manifest") args.manifest = argv[++i];
    else if (a === "--no-strict") args.noStrict = true;
  }
  return args;
}

/**
 * 从 HTML 提取：
 * - CSS: <link rel="stylesheet" href="...">
 * - JS : <script src="..."></script>
 *
 * 注意：这不是完整 HTML 解析器，但对工程化 index.html 足够且稳定。
 */
function extractAssetsFromHtml(html) {
  const linkRe = /<link\b[^>]*rel=["']stylesheet["'][^>]*href=["']([^"']+)["'][^>]*>\s*/gi;
  const scriptSrcRe = /<script\b[^>]*src=["']([^"']+)["'][^>]*>\s*<\/script>\s*/gi;

  const css = [];
  const js = [];

  let m;
  while ((m = linkRe.exec(html))) css.push(m[1]);
  while ((m = scriptSrcRe.exec(html))) js.push(m[1]);

  return { css, js };
}

function removeExternalAssetTags(html) {
  const linkTagRe = /<link\b[^>]*rel=["']stylesheet["'][^>]*href=["']([^"']+)["'][^>]*>\s*/gi;
  const scriptTagRe = /<script\b[^>]*src=["']([^"']+)["'][^>]*>\s*<\/script>\s*/gi;
  return html.replace(linkTagRe, "").replace(scriptTagRe, "");
}

function loadManifest(rootAbs, manifestPathArg) {
  const defaultName = "pack.manifest.json";
  let mp = null;

  if (manifestPathArg) mp = path.resolve(rootAbs, manifestPathArg);
  else {
    const candidate = path.resolve(rootAbs, defaultName);
    if (fs.existsSync(candidate)) mp = candidate;
  }
  if (!mp) return {};
  if (!fs.existsSync(mp)) throw new Error(`manifest not found: ${mp}`);
  return JSON.parse(readText(mp));
}

/**
 * mode:
 *   auto   : 用 HTML 自动提取列表
 *   manual : 用 manifest.list
 *   merge  : auto + (manifest.list 去重补充)
 */
function resolveAssetList(autoList, cfg) {
  const mode = String(cfg?.mode || "auto").toLowerCase();
  const list = Array.isArray(cfg?.list) ? cfg.list : [];
  const exclude = new Set(Array.isArray(cfg?.exclude) ? cfg.exclude : []);

  let base;
  if (mode === "auto") base = [...autoList];
  else if (mode === "manual") base = [...list];
  else if (mode === "merge") {
    base = [...autoList];
    for (const x of list) if (!base.includes(x)) base.push(x);
  } else {
    throw new Error(`invalid mode: ${mode}, expected auto/manual/merge`);
  }

  return base.filter((x) => !exclude.has(x));
}

function inlineCssBlock(href, cssText) {
  return `\n<!-- inlined: ${href} -->\n<style>\n${cssText}\n</style>\n`;
}
function inlineJsBlock(src, jsText) {
  return `\n<!-- inlined: ${src} -->\n<script>\n${safeInlineScript(jsText)}\n</script>\n`;
}

function verifySymbols(outputHtml, symbols) {
  const result = {};
  for (const s of symbols) {
    const esc = s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const re = new RegExp(
      `(\\bfunction\\s+${esc}\\b|\\bconst\\s+${esc}\\b|\\blet\\s+${esc}\\b|\\bvar\\s+${esc}\\b|\\b${esc}\\s*=\\s*function\\b)`
    );
    result[s] = re.test(outputHtml);
  }
  return result;
}

function main() {
  const args = parseArgs(process.argv);
  const rootAbs = path.resolve(args.root);
  const manifest = loadManifest(rootAbs, args.manifest);

  const inputHtml = args.in || manifest.input_html || "index.html";
  const outputHtml = args.out || manifest.output_html || "ab-toolbox-complete.html";
  const strict = !args.noStrict;

  const inPath = path.resolve(rootAbs, inputHtml);
  if (!fs.existsSync(inPath)) throw new Error(`input html not found: ${inPath}`);

  let html = readText(inPath);

  const { css: autoCss, js: autoJs } = extractAssetsFromHtml(html);

  const cssList = resolveAssetList(autoCss, manifest.css || {});
  const jsList = resolveAssetList(autoJs, manifest.js || {});
  const inject = manifest.inject || {};
  const verifyList = Array.isArray(manifest.verify_symbols) ? manifest.verify_symbols : [];

  // 去掉外链标签
  html = removeExternalAssetTags(html);

  const missing = [];
  const remoteAssets = [];

  // 内联 CSS
  const cssBlocks = [];
  for (const href of cssList) {
    if (isRemoteUrl(href)) {
      remoteAssets.push(href);
      continue;
    }
    const p = path.resolve(rootAbs, href);
    if (!fs.existsSync(p)) {
      missing.push(href);
      continue;
    }
    cssBlocks.push(inlineCssBlock(href, readText(p)));
  }

  // 内联 JS
  const jsBlocks = [];
  for (const src of jsList) {
    if (isRemoteUrl(src)) {
      remoteAssets.push(src);
      continue;
    }
    const p = path.resolve(rootAbs, src);
    if (!fs.existsSync(p)) {
      missing.push(src);
      continue;
    }
    jsBlocks.push(inlineJsBlock(src, readText(p)));
  }

  if (strict && missing.length) {
    throw new Error(`missing local assets:\n${missing.map((x) => `- ${x}`).join("\n")}`);
  }

  // 额外注入（扩展点）
  let headExtra = "";
  for (const fp of (inject.head_before_end || [])) {
    const p = path.resolve(rootAbs, fp);
    if (fs.existsSync(p)) headExtra += `\n<!-- injected: ${fp} -->\n${readText(p)}\n`;
    else missing.push(fp);
  }
  let bodyExtra = "";
  for (const fp of (inject.body_before_end || [])) {
    const p = path.resolve(rootAbs, fp);
    if (fs.existsSync(p)) bodyExtra += `\n<!-- injected: ${fp} -->\n${readText(p)}\n`;
    else missing.push(fp);
  }

  const cssBlob = cssBlocks.join("");
  const jsBlob = jsBlocks.join("");

  // 注入到 </head> 前
  if (/<\/head>/i.test(html)) {
    html = html.replace(/<\/head>/i, `${cssBlob}${headExtra}\n</head>`);
  } else {
    html = `${cssBlob}${headExtra}\n${html}`;
  }

  // 注入到 </body> 前
  if (/<\/body>/i.test(html)) {
    html = html.replace(/<\/body>/i, `${jsBlob}${bodyExtra}\n</body>`);
  } else {
    html = `${html}\n${jsBlob}${bodyExtra}\n`;
  }

  // 文件头
  const header =
    `<!--\n` +
    `AB工具箱 - 单文件版本（Node 可扩展打包）\n` +
    `打包时间: ${nowStr()}\n` +
    `输入: ${inputHtml}\n` +
    `输出: ${outputHtml}\n` +
    `CSS 内联: ${cssBlocks.length}\n` +
    `JS 内联: ${jsBlocks.length}\n` +
    (remoteAssets.length ? `远程资源（未内联）: ${remoteAssets.length}\n` : "") +
    (missing.length ? `缺失资源: ${missing.length}\n` : "") +
    `说明: 该文件可直接离线打开；如存在远程资源，需联网。\n` +
    `-->\n`;

  html = header + html;

  const outPath = path.resolve(rootAbs, outputHtml);
  writeText(outPath, html);

  // report
  const sizeKB = (fs.statSync(outPath).size / 1024).toFixed(2);
  console.log("✅ 打包完成");
  console.log(`📄 输出: ${outPath}`);
  console.log(`📦 大小: ${sizeKB} KB`);

  if (remoteAssets.length) {
    console.log("⚠️ 存在远程资源（未内联）：");
    for (const x of remoteAssets) console.log(`  - ${x}`);
  }
  if (missing.length) {
    console.log("⚠️ 缺失资源：");
    for (const x of missing) console.log(`  - ${x}`);
  }

  if (verifyList.length) {
    console.log("\n🔍 关键符号验证：");
    const vr = verifySymbols(html, verifyList);
    for (const [k, ok] of Object.entries(vr)) {
      console.log(`  ${ok ? "✅" : "❌"} ${k}`);
    }
    if (!Object.values(vr).every(Boolean)) {
      console.log("\n⚠️ 有关键符号未命中：可能未被打包或命名变化；建议用 manifest 强控 js 顺序或检查模块导出方式。");
    }
  }
}

try {
  main();
} catch (e) {
  console.error("❌ 打包失败：", e && e.message ? e.message : e);
  process.exit(1);
}
