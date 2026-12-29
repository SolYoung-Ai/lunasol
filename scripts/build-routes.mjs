#!/usr/bin/env node
/**
 * 生成无 # 路径路由（History API）的静态入口文件（零依赖，Node 18+）：
 *   pricing.html、template.html、category.html … — 每个固定路径一份与 index.html 相同的 SPA 壳，
 *     GitHub Pages 会把 /pricing 映射到 pricing.html 并返回 200（无需服务端重写）
 *   404.html — 兜底 SPA 壳：未预生成入口的动态路径（如 /category/<id>、/template/<id>）由它渲染页面
 *
 * 用法：node scripts/build-routes.mjs
 * 注意：修改 index.html（头部/资源版本号/导航）后需要重新执行本脚本。
 */
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

// 所有固定路由（/category、/template、/pay 的 id 走 query 参数，入口文件共用）
const ROUTES = [
  "pricing",
  "replace",
  "me",
  "account",
  "admin",
  "about",
  "login",
  "register",
  "reset-password",
  "create",
  "advocate",
  "template",
  "category",
  "pay",
  "terms",
  "privacy",
  "refund",
  "disclaimer",
  "contribution",
  "ip",
  "advocate-terms",
];

const indexHtml = readFileSync(path.join(ROOT, "index.html"), "utf8");
// 子页面入口不继承首页的 canonical / og:url，避免向搜索引擎声明成首页
const shell = indexHtml
  .replace(/[ \t]*<link rel="canonical"[^>]*>\r?\n?/, "")
  .replace(/[ \t]*<meta property="og:url"[^>]*>\r?\n?/, "");
if (shell.includes('rel="canonical"')) {
  throw new Error("canonical 未按预期移除，请检查 index.html");
}
if (!shell.includes("/app.js?v=") || !shell.includes("/style.css?v=")) {
  throw new Error("index.html 的资源路径应为绝对路径（/app.js、/style.css），否则子路径页面会加载失败");
}
for (const r of ROUTES) {
  writeFileSync(path.join(ROOT, `${r}.html`), shell);
}
// 404 兜底：GitHub Pages 对未匹配路径返回 404.html 的内容（HTTP 状态下限仍为 404，但 SPA 可正常渲染）
const fallback = shell.replace("</head>", '  <meta name="robots" content="noindex">\n</head>');
writeFileSync(path.join(ROOT, "404.html"), fallback);
console.log(`build-routes: 已生成 ${ROUTES.length} 个路由入口 + 404.html（shell ${shell.length} 字节）`);
