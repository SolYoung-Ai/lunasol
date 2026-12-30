#!/usr/bin/env node
/**
 * 生成模板分享落地页与 SEO 文件（零依赖，Node 18+）：
 *   templates/<id>/index.html  — 每条模板一个可被搜索/社交平台抓取的静态落地页（含 OG / JSON-LD / 摘要）
 *   sitemap.xml               — 首页 + 全部模板落地页
 *   robots.txt                — 允许抓取并声明 sitemap
 *
 * 用法：
 *   node scripts/build-seo.mjs
 *   LS_API_BASE=http://127.0.0.1:8787 node scripts/build-seo.mjs   # 本地联调
 *   SITE_URL=https://lunasol.work node scripts/build-seo.mjs
 */
import { execFile } from "node:child_process";
import { mkdir, readdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SITE = (process.env.SITE_URL || "https://lunasol.work").replace(/\/+$/, "");

async function resolveApiBase() {
  if (process.env.LS_API_BASE) return process.env.LS_API_BASE.replace(/\/+$/, "");
  try {
    const conf = await readFile(path.join(ROOT, "config.js"), "utf8");
    const m = conf.match(/apiBase\s*:\s*["']([^"']+)["']/);
    if (m && m[1]) return m[1].replace(/\/+$/, "");
  } catch {
    /* 读不到 config.js 时使用线上地址 */
  }
  return "https://lunasol-api.solyoung.top";
}

const esc = (s) =>
  String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

const safeColor = (c) => (/^#[0-9a-fA-F]{3,8}$/.test(String(c || "")) ? c : "#111827");
const normalizeRatio = (r) => {
  const m = /^([1-9]\d?):([1-9]\d?)$/.exec(String(r || "").trim().replace(/[／/]/g, ":"));
  return m ? `${m[1]}:${m[2]}` : "";
};

function absoluteMedia(cover, apiBase) {
  const s = String(cover || "").trim();
  if (!s) return "";
  if (/^https?:\/\//i.test(s)) return s;
  if (s.startsWith("/api/media/")) return apiBase + s;
  if (/^[A-Za-z0-9_./-]+$/.test(s) && !s.startsWith("//")) return `${SITE}/${s.replace(/^\/+/, "")}`;
  return "";
}

function pageHtml(t, apiBase) {
  const cat = encodeURIComponent(t.cat || "");
  const points = Number.isFinite(Number(t.points)) ? Number(t.points) : 20;
  const color = safeColor(t.color);
  const icon = String(t.icon || t.catIcon || "✦").trim();
  const cover = absoluteMedia(t.cover, apiBase);
  // 封面留空时与前台一致：取前 4 张条目图拼成 2×2 封面
  const previews = (!cover && Array.isArray(t.previewImages) ? t.previewImages : [])
    .map((x) => absoluteMedia(x, apiBase))
    .filter(Boolean)
    .filter((x, i, arr) => arr.indexOf(x) === i)
    .slice(0, 4);
  const ratio = normalizeRatio(t.ratio);
  const ratioCss = ratio ? ratio.replace(":", " / ") : "";
  const coverAuto = !ratio && !!cover;
  const coverCollage = !cover && previews.length > 0;
  const ogImage = cover || previews[0] || `${SITE}/og-image.png?v=2`;
  const pageUrl = `${SITE}/templates/${t.id}/`;
  const catLink = `${SITE}/category?id=${cat}`;
  const detailLink = `${SITE}/template?id=${t.id}`;
  const catName = String(t.catName || "设计").trim();
  const title = String(t.title || "").trim();
  const tags = (Array.isArray(t.tags) ? t.tags : [])
    .map((x) => String(x == null ? "" : x).trim())
    .filter(Boolean)
    .slice(0, 10);

  const ogTitle = `${title} · ${catName} AI 提示词模板`;
  const itemCount = Number.isFinite(Number(t.itemCount)) ? Number(t.itemCount) : 0;
  const desc = `${title}：面向${catName}场景${tags.length ? `（${tags.join(" / ")}）` : ""}的 AI 设计提示词模板，全模型通用、适配所有生图 AI 工具，${itemCount ? `整组含 ${itemCount} 个提示词，` : ""}${points} 积分即可解锁完整中英文提示词与统一的使用技巧。`;
  const keywords = [...tags, catName, "AI设计提示词", "AI绘画提示词", "全模型通用", "LunaSol"].filter(Boolean).join(",");
  const lead = `${title} 是 LunaSol 收录的${catName}场景 AI 设计提示词模板${itemCount ? `，整组包含 ${itemCount} 张示例图与一一对应的提示词` : ""}，全模型通用、适配所有生图 AI 工具（不限于 GPT / 即梦 / Midjourney / Stable Diffusion 等）。解锁后可逐张滑动查看完整中文提示词、英文提示词与统一的使用技巧，一键复制到任意生图工具即可使用。`;

  const ld = {
    "@context": "https://schema.org",
    "@type": "CreativeWork",
    name: title,
    description: desc,
    genre: catName,
    ...(tags.length ? { keywords: tags.join(",") } : {}),
    inLanguage: "zh-CN",
    url: pageUrl,
    image: ogImage,
    ...(/^\d{4}-\d{2}-\d{2}/.test(String(t.created || "")) ? { datePublished: String(t.created).slice(0, 10) } : {}),
    isPartOf: { "@type": "WebSite", name: "LunaSol", url: `${SITE}/` },
    author: { "@type": "Organization", name: "LunaSol", url: `${SITE}/` },
  };

  return `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(ogTitle)} – LunaSol</title>
<meta name="description" content="${esc(desc)}">
<meta name="keywords" content="${esc(keywords)}">
<meta name="robots" content="index,follow">
<meta name="theme-color" content="#0b0d12">
<link rel="canonical" href="${esc(pageUrl)}">
<link rel="icon" href="${SITE}/favicon.ico" sizes="any">
<link rel="icon" type="image/png" sizes="64x64" href="${SITE}/assets/brand/favicon-64.png">
<link rel="apple-touch-icon" sizes="180x180" href="${SITE}/assets/brand/apple-touch-icon-180.png">
<link rel="manifest" href="${SITE}/site.webmanifest">
<meta property="og:type" content="article">
<meta property="og:site_name" content="LunaSol">
<meta property="og:locale" content="zh_CN">
<meta property="og:title" content="${esc(ogTitle)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${esc(pageUrl)}">
<meta property="og:image" content="${esc(ogImage)}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${esc(ogTitle)}">
<meta name="twitter:description" content="${esc(desc)}">
<meta name="twitter:image" content="${esc(ogImage)}">
<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, "\\u003c")}</script>
<style>
:root{--brand:#f97316;--brand-dark:#ea580c;--ink:#0b0d12;--ink2:#2b2f38;--muted:#7c818c;--line:#e9eaef;--bg:#f6f6f7;--c:${color}}
*{box-sizing:border-box}
body{margin:0;font-family:-apple-system,BlinkMacSystemFont,"PingFang SC","HarmonyOS Sans SC","Microsoft YaHei",sans-serif;color:var(--ink);background:var(--bg);line-height:1.6;-webkit-font-smoothing:antialiased}
a{color:inherit;text-decoration:none}
.nav{display:flex;align-items:center;justify-content:space-between;gap:16px;max-width:980px;margin:0 auto;padding:16px 20px}
.brand{display:inline-flex;align-items:center;gap:8px;font-size:20px;font-weight:800;letter-spacing:-.02em}
.brand img{height:28px;width:auto}
.brand b{color:var(--brand)}
.nav-cta{font-size:13px;font-weight:600;color:var(--ink2);padding:7px 14px;border:1px solid #dcdee6;border-radius:999px;background:#fff}
.nav-cta:hover{border-color:#c4c8d2}
main{max-width:980px;margin:0 auto;padding:6px 20px 40px}
.crumb{display:flex;flex-wrap:wrap;gap:6px;font-size:12.5px;color:var(--muted);margin:10px 2px 16px}
.crumb a:hover{color:var(--ink)}
.crumb em{font-style:normal;color:var(--ink2);max-width:340px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.card{display:grid;grid-template-columns:minmax(0,.86fr) minmax(0,1.14fr);gap:0;background:#fff;border:1px solid var(--line);border-radius:26px;overflow:hidden;box-shadow:0 14px 40px rgba(11,13,18,.07)}
.cover{position:relative;aspect-ratio:var(--ratio,3/4);display:flex;align-items:center;justify-content:center;background:linear-gradient(135deg,var(--c),var(--c));background:radial-gradient(520px 340px at 85% 8%,rgba(255,255,255,.24),transparent 62%),linear-gradient(135deg,var(--c),color-mix(in srgb,var(--c) 72%,#000))}
.cover img{width:100%;height:100%;object-fit:cover;display:block}
.cover.cover-auto{aspect-ratio:auto}
.cover.cover-auto img{height:auto;object-fit:initial}
.cover.cover-collage{aspect-ratio:var(--ratio,1/1)}
.collage{position:absolute;inset:0;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));grid-template-rows:repeat(2,minmax(0,1fr));gap:2px;background:#fff}
.collage-cell{position:relative;overflow:hidden;min-width:0;min-height:0;display:block}
.collage-cell img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;display:block}
.collage-1{grid-template-columns:1fr;grid-template-rows:1fr}
.collage-2{grid-template-columns:repeat(2,minmax(0,1fr));grid-template-rows:1fr}
.collage-3 .collage-cell:first-child{grid-row:span 2}
.cover .emoji{font-size:92px;line-height:1;filter:drop-shadow(0 12px 26px rgba(0,0,0,.18))}
.price{position:absolute;left:18px;bottom:18px;padding:6px 14px;border-radius:999px;background:rgba(11,13,18,.78);color:#fff;font-size:13px;font-weight:700;backdrop-filter:blur(6px)}
.body{padding:34px 36px 32px;display:flex;flex-direction:column;align-items:flex-start}
.tags{display:flex;flex-wrap:wrap;gap:8px;margin-bottom:14px}
.tags a,.tags span{display:inline-flex;align-items:center;gap:4px;padding:5px 11px;border-radius:999px;font-size:12px;font-weight:600;background:#f3f4f6;color:var(--ink2)}
.tags a{background:#fff4ea;color:#c2410c}
.tags a.tag-link{background:#f3f4f6;color:var(--ink2)}
.tags a.tag-link:hover{background:#fff4ea;color:#c2410c}
h1{margin:0 0 12px;font-size:clamp(24px,3.4vw,34px);line-height:1.28;letter-spacing:-.03em;font-weight:800}
.lead{margin:0 0 18px;font-size:14.5px;line-height:1.85;color:var(--ink2)}
.feats{margin:0 0 24px;padding:0;list-style:none;display:flex;flex-direction:column;gap:9px;font-size:13.5px;color:var(--ink2)}
.feats li{display:flex;align-items:flex-start;gap:8px}
.feats li::before{content:"";flex:0 0 auto;width:16px;height:16px;margin-top:3px;border-radius:50%;background:var(--brand) url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%23fff' stroke-width='3' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='m5 12.5 4.2 4.2L19 7'/%3E%3C/svg%3E") center/11px no-repeat}
.actions{display:flex;flex-wrap:wrap;gap:10px;width:100%}
.btn{display:inline-flex;align-items:center;justify-content:center;gap:6px;padding:12px 22px;border-radius:999px;font-size:14px;font-weight:700;transition:.16s}
.btn.primary{background:linear-gradient(135deg,#fb923c,#f97316 55%,#ea580c);color:#fff;box-shadow:0 10px 24px rgba(249,115,22,.28)}
.btn.primary:hover{box-shadow:0 12px 30px rgba(249,115,22,.36);transform:translateY(-1px)}
.btn.ghost{background:#fff;color:var(--ink);border:1px solid #dcdee6}
.btn.ghost:hover{border-color:#c4c8d2}
.hint{margin:16px 0 0;font-size:12px;color:var(--muted)}
footer{max-width:980px;margin:0 auto;padding:0 20px 34px;font-size:12px;color:var(--muted)}
footer a:hover{color:var(--ink)}
@media(max-width:760px){
  .card{grid-template-columns:1fr}
  .body{padding:24px 20px 24px}
  .cover{height:auto;min-height:0;aspect-ratio:var(--ratio,3/4)}
  .cover.cover-auto{aspect-ratio:auto}
  .actions .btn{flex:1 1 auto}
}
</style>
</head>
<body>
<header class="nav">
  <a class="brand" href="${SITE}/"><img src="${SITE}/logo.png?v=2" alt="LunaSol" width="29" height="28"><span>Luna<b>Sol</b></span></a>
  <a class="nav-cta" href="${SITE}/category?id=all">全部模板</a>
</header>
<main>
  <nav class="crumb" aria-label="面包屑"><a href="${SITE}/">首页</a><span>/</span><a href="${catLink}">${esc(catName)}</a><span>/</span><em>${esc(title)}</em></nav>
  <article class="card">
    <div class="cover${coverAuto ? " cover-auto" : ""}${coverCollage ? " cover-collage" : ""}"${ratioCss ? ` style="--ratio:${ratioCss}"` : ""}>${
      cover
        ? `<img src="${esc(cover)}" alt="${esc(title)} 封面" loading="eager">`
        : coverCollage
          ? `<div class="collage collage-${previews.length}">${previews.map((u) => `<span class="collage-cell"><img src="${esc(u)}" alt="" loading="lazy"></span>`).join("")}</div>`
          : `<span class="emoji" aria-hidden="true">${esc(icon)}</span>`
    }<span class="price">${points} 积分</span></div>
    <div class="body">
      <div class="tags"><a href="${catLink}">${esc(catName)}</a><span>全模型通用</span>${tags
        .map((tag) => `<a class="tag-link" href="${SITE}/category?id=all&tag=${encodeURIComponent(tag)}">#${esc(tag)}</a>`)
        .join("")}<span>持续更新</span></div>
      <h1>${esc(title)}</h1>
      <p class="lead">${esc(lead)}</p>
      <ul class="feats">
        <li>每张图对应完整中文提示词 + 英文提示词，解锁后一键复制</li>
        <li>每组可含多张图与多条提示词，附带统一的使用技巧与平台适配</li>
        <li>解锁后永久可见，全模型通用，适配所有生图 AI 工具</li>
      </ul>
      <div class="actions">
        <a class="btn primary" href="${detailLink}">进入模板详情 →</a>
        <a class="btn ghost" href="${SITE}/category?id=${cat}">浏览${esc(catName)}模板</a>
      </div>
      <p class="hint">每个模板按组定价，积分解锁 · 299 元永久订阅全站 · ${esc(SITE.replace(/^https?:\/\//, ""))}</p>
    </div>
  </article>
</main>
<footer>© 2026 LunaSol · <a href="${SITE}/about">关于</a> · <a href="${SITE}/terms">用户协议</a> · <a href="${SITE}/privacy">隐私政策</a> · <a href="${SITE}/refund">退款说明</a> · <a href="https://xhslink.com/o/AWLhvLaj5W1" target="_blank" rel="noopener">小红书</a></footer>
</body>
</html>
`;
}

// GitHub Actions 的出口 IP 属数据中心网段，Cloudflare 会对 Node/undici 的 TLS 指纹直接发起
// Managed Challenge（HTTP 403, cf-mitigated: challenge），即使带浏览器 UA 也一样；
// 实测系统 curl 带浏览器 UA 可稳定通过。因此优先用 curl 拉取公开目录，Node fetch 仅作兜底。
const CATALOG_UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

function fetchCatalogWithCurl(url) {
  return new Promise((resolve, reject) => {
    execFile(
      "curl",
      [
        "-sS",
        "--max-time",
        "30",
        "--connect-timeout",
        "10",
        "-A",
        CATALOG_UA,
        "-H",
        "Accept: application/json, text/plain, */*",
        "-H",
        "Accept-Language: zh-CN,zh;q=0.9,en;q=0.8",
        "-w",
        "\n__STATUS__%{http_code}",
        url,
      ],
      { encoding: "utf8", maxBuffer: 8 * 1024 * 1024 },
      (err, stdout, stderr) => {
        if (err) return reject(new Error(`curl 调用失败：${(stderr || err.message).trim().slice(0, 200)}`));
        const m = /__STATUS__(\d{3})\s*$/.exec(stdout);
        const status = m ? Number(m[1]) : 0;
        const body = m ? stdout.slice(0, m.index) : stdout;
        if (status !== 200) {
          const snippet = body.replace(/\s+/g, " ").trim().slice(0, 200);
          const e = new Error(`拉取模板目录失败：HTTP ${status}（${url}）body=${snippet || "<empty>"}`);
          if (status >= 400 && status < 500) e.fatal = true;
          return reject(e);
        }
        try {
          resolve(JSON.parse(body));
        } catch (e) {
          reject(new Error(`模板目录不是合法 JSON：${e.message}`));
        }
      },
    );
  });
}

async function fetchCatalogWithFetch(url) {
  const res = await fetch(url, {
    headers: { Accept: "application/json", "User-Agent": CATALOG_UA },
    signal: AbortSignal.timeout(20000),
  });
  if (!res.ok) {
    const diag = ["server", "content-type", "cf-mitigated", "cf-ray"]
      .map((k) => `${k}=${res.headers.get(k) || "-"}`)
      .join(", ");
    throw new Error(`HTTP ${res.status}（${diag}）`);
  }
  return res.json();
}

async function fetchCatalog(apiBase) {
  const url = `${apiBase}/api/catalog`;
  let curlErr;
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      return await fetchCatalogWithCurl(url);
    } catch (e) {
      curlErr = e;
      if (e.fatal) break; // 4xx（含 Cloudflare 挑战）重试无意义
      if (attempt < 3) await new Promise((r) => setTimeout(r, attempt * 1500));
    }
  }
  try {
    return await fetchCatalogWithFetch(url);
  } catch (e) {
    throw new Error(`${curlErr ? curlErr.message : "curl 不可用"}；Node fetch 兜底也失败：${e.message}`);
  }
}

async function main() {
  const apiBase = await resolveApiBase();
  const data = await fetchCatalog(apiBase);
  if (!Array.isArray(data.templates)) throw new Error("模板目录数据格式异常，已中止生成");
  // 只处理数字 id，避免异常数据写错目录；空目录是合法状态（会清理已下架落地页）
  const templates = data.templates.filter((t) => t && /^\d+$/.test(String(t.id)));
  if (!templates.length) console.warn("[build-seo] 当前目录没有模板，将清理旧落地页，仅保留首页 sitemap 条目");

  const dir = path.join(ROOT, "templates");
  await mkdir(dir, { recursive: true });
  const ids = new Set(templates.map((t) => String(t.id)));
  for (const t of templates) {
    const out = path.join(dir, String(t.id));
    await mkdir(out, { recursive: true });
    await writeFile(path.join(out, "index.html"), pageHtml(t, apiBase), "utf8");
  }
  // 清理已下架模板的旧落地页
  for (const name of await readdir(dir)) {
    if (/^\d+$/.test(name) && !ids.has(name)) {
      await rm(path.join(dir, name), { recursive: true, force: true });
    }
  }

  const urls = [
    `<url><loc>${SITE}/</loc><changefreq>daily</changefreq><priority>1.0</priority></url>`,
    ...templates.map((t) => {
      const lastmod = /^\d{4}-\d{2}-\d{2}/.test(String(t.created || ""))
        ? `<lastmod>${String(t.created).slice(0, 10)}</lastmod>`
        : "";
      return `<url><loc>${SITE}/templates/${t.id}/</loc>${lastmod}<changefreq>weekly</changefreq><priority>0.8</priority></url>`;
    }),
  ];
  const sitemap = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join(
    "\n",
  )}\n</urlset>\n`;
  await writeFile(path.join(ROOT, "sitemap.xml"), sitemap, "utf8");

  const robots = `User-agent: *\nAllow: /\n\nSitemap: ${SITE}/sitemap.xml\n`;
  await writeFile(path.join(ROOT, "robots.txt"), robots, "utf8");

  console.log(`已生成 ${templates.length} 个模板落地页、sitemap.xml、robots.txt（数据来源：${apiBase}）`);
}

main().catch((err) => {
  console.error("[build-seo] 失败：", err.message);
  process.exit(1);
});
