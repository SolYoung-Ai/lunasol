// LunaSol 前端：模板、用户、积分、订单、解锁、收藏全部走 API（API 地址见 config.js）
const API = ((window.LS_CONFIG && window.LS_CONFIG.apiBase) || "").replace(/\/$/, "");
const $ = (s) => document.querySelector(s);
const state = {
  token: localStorage.getItem("ls_token") || "",
  user: null,
  catalog: { categories: [], templates: [], plans: [] },
  detail: null,
  admin: null,
  ready: false,
  routeSeq: 0,
  pollTimer: null,
  codeTimer: null,
  lastEmail: "",
};

const ICONS = {
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
  arrow: '<path d="M5 12h14"/><path d="m13 6 6 6-6 6"/>',
  chev: '<path d="m9 6 6 6-6 6"/>',
  lock: '<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
  unlock: '<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 7.5-2"/>',
  copy: '<rect x="9" y="9" width="10" height="10" rx="2"/><path d="M5 15V6a2 2 0 0 1 2-2h8"/>',
  heart: '<path d="M12 20.5s-7-4.35-7-10a4 4 0 0 1 7-2.65A4 4 0 0 1 19 10.5c0 5.65-7 10-7 10z"/>',
  check: '<path d="m5 12.5 4.2 4.2L19 7"/>',
  sparkle: '<path d="m12 3 1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3z"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4.5 20a7.5 7.5 0 0 1 15 0"/>',
  mail: '<rect x="3" y="5" width="18" height="14" rx="3"/><path d="m4 7 8 6 8-6"/>',
  shield: '<path d="M12 3 5 6v5c0 4.4 3 8 7 10 4-2 7-5.6 7-10V6l-7-3z"/><path d="m9 12 2 2 4-4"/>',
  logout: '<path d="M10 5H6a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h4"/><path d="M15 8l4 4-4 4"/><path d="M19 12H9"/>',
  clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
  coin: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5v9M9.5 10.2c0-1 1.1-1.8 2.5-1.8s2.5.8 2.5 1.8-1 1.6-2.5 1.8-2.5.8-2.5 1.8 1.1 1.8 2.5 1.8 2.5-.8 2.5-1.8"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
  box: '<path d="M4 8.5 12 4l8 4.5v7L12 20l-8-4.5v-7z"/><path d="m4 8.5 8 4.5 8-4.5"/><path d="M12 13v7"/>',
  image: '<rect x="3" y="4" width="18" height="16" rx="3"/><circle cx="8.5" cy="9.5" r="1.5"/><path d="m21 16-4.5-4.5L7 20"/>',
};
function ico(name, cls = "") {
  return `<svg class="ico ${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name] || ""}</svg>`;
}
function esc(s) {
  return String(s == null ? "" : s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
}
function safeColor(c) {
  return /^#[0-9a-fA-F]{3,8}$/.test(String(c || "")) ? c : "#111827";
}
function setTitle(title) {
  document.title = title ? `${title} · LunaSol` : "LunaSol · 设计师AI工作台";
}
function toast(m) {
  document.querySelectorAll(".toast").forEach((el) => el.remove());
  const t = document.createElement("div");
  t.className = "toast";
  t.innerHTML = `${ico("check")}<span>${esc(m)}</span>`;
  document.body.append(t);
  setTimeout(() => t.remove(), 2600);
}
function clearAuth() {
  state.token = "";
  state.user = null;
  localStorage.removeItem("ls_token");
}

async function api(path, opts = {}) {
  const headers = {};
  if (opts.body !== undefined) headers["Content-Type"] = "application/json";
  if (state.token) headers.Authorization = "Bearer " + state.token;
  let res;
  try {
    res = await fetch(API + path, {
      method: opts.method || "GET",
      headers,
      body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
    });
  } catch {
    throw new Error("网络异常，请稍后重试");
  }
  let data = null;
  try {
    data = await res.json();
  } catch {
    /* 非 JSON 响应 */
  }
  if (res.status === 401 && state.token) clearAuth();
  if (!res.ok) {
    const err = new Error((data && data.error) || `请求失败（${res.status}）`);
    err.status = res.status;
    throw err;
  }
  return data;
}

function unlocked(t) {
  const u = state.user;
  return !!(u && (u.forever || u.isAdmin || (u.unlocked || []).includes(t.id)));
}
function updateNav() {
  const h = location.hash.slice(2) || "";
  const seg = h.split("?")[0].split("/");
  let key = "home";
  if (seg[0] === "category" || seg[0] === "template") key = "templates";
  else if (seg[0] === "pricing") key = "pricing";
  else if (seg[0] === "me") key = "me";
  else if (seg[0] === "admin") key = "admin";
  document.querySelectorAll(".nav a[data-nav]").forEach((a) => {
    a.classList.toggle("active", a.dataset.nav === key);
  });
}
function authbar() {
  const u = state.user;
  const adminLink = $("#nav-admin");
  if (adminLink) adminLink.style.display = u && u.isAdmin ? "" : "none";
  const bar = $("#authbar");
  if (bar) {
    bar.innerHTML = u
      ? `<a class="user-chip" href="#/me" title="${esc(u.email)}"><span class="avatar">${esc((u.email || "?").slice(0, 1).toUpperCase())}</span><span class="user-meta"><span class="user-email">${esc(
          u.email,
        )}</span><span class="user-sub">${u.forever ? "永久会员" : u.points + " 积分"}</span></span></a>`
      : `<a class="btn btn-dark btn-sm" href="#/login">登录</a>`;
  }
  updateNav();
}
function toggleMenu() {
  const open = document.body.classList.toggle("nav-open");
  const btn = $("#menu-btn");
  if (btn) btn.setAttribute("aria-expanded", open ? "true" : "false");
}
function closeMenu() {
  document.body.classList.remove("nav-open");
  const btn = $("#menu-btn");
  if (btn) btn.setAttribute("aria-expanded", "false");
}

function coverBg(t) {
  const color = safeColor(t.color);
  return `background:linear-gradient(135deg,${color},${color}99)`;
}
function coverHtml(t, extra = "") {
  const inner = t.cover ? `<img src="${esc(t.cover)}" alt="${esc(t.title)}" loading="lazy">` : esc(t.icon || "");
  return `<div class="cover ${extra}" style="${coverBg(t)}">${inner}</div>`;
}
function card(t) {
  const isUn = unlocked(t);
  return `<a class="card" href="#/template/${t.id}">
    <div class="card-media">${coverHtml(t)}<span class="card-badge">${
      isUn ? '<span class="badge-unlocked">已解锁</span>' : `<span class="badge-price">${t.points} 积分</span>`
    }</span></div>
    <div class="card-body">
      <div class="card-cat"><span>${esc(t.catName)}</span>${t.tool ? `<span class="dot-sep">·</span><span>${esc(t.tool)}</span>` : ""}</div>
      <h3>${esc(t.title)}</h3>
      <div class="card-foot"><span>解锁 ${t.unlocks}</span><span>收藏 ${t.favs}</span></div>
    </div>
  </a>`;
}
function cats(on) {
  const list = state.catalog.categories;
  return `<div class="cats"><a class="${on === "all" ? "on" : ""}" href="#/category/all">全部</a>${list
    .map(
      (c) =>
        `<a class="${on === c.id ? "on" : ""}" href="#/category/${encodeURIComponent(c.id)}">${
          c.icon ? `<span class="cat-ico">${esc(c.icon)}</span>` : ""
        }${esc(c.name)}</a>`,
    )
    .join("")}</div>`;
}
function emptyState(iconName, title, desc, action = "") {
  return `<div class="empty-state"><div class="empty-icon">${ico(iconName)}</div><h3>${esc(title)}</h3>${
    desc ? `<p>${esc(desc)}</p>` : ""
  }${action}</div>`;
}
function errorCard(title, msg, action = "") {
  return `<div class="empty-card"><div class="empty-icon">${ico("sparkle")}</div><h2>${esc(title)}</h2><p>${esc(msg)}</p>${action}</div>`;
}
function loadingBlock(text = "加载中…") {
  return `<div class="loading-block"><span class="spinner"></span><span>${esc(text)}</span></div>`;
}
function detailSkeleton() {
  return `<div class="skeleton-layout"><div class="sk sk-cover"></div><div><div class="sk sk-line w60"></div><div class="sk sk-line title"></div><div class="sk sk-line w80"></div><div class="sk sk-line"></div><div class="sk sk-line w60"></div><div class="sk sk-line w80"></div></div></div>`;
}
function statusBadge(s) {
  return s === "paid"
    ? '<span class="status status-paid">已支付</span>'
    : s === "closed"
      ? '<span class="status status-closed">已关闭</span>'
      : '<span class="status status-pending">待支付</span>';
}
function catHref(id, params = {}) {
  const sp = new URLSearchParams();
  Object.keys(params).forEach((k) => {
    if (params[k]) sp.set(k, params[k]);
  });
  const qs = sp.toString();
  return `#/category/${encodeURIComponent(id)}${qs ? "?" + qs : ""}`;
}

/* ---------------- 首页 / 分类 / 定价 ---------------- */

function heroSearch(e) {
  e.preventDefault();
  const q = ($("#q") && $("#q").value.trim()) || "";
  location.hash = q ? `#/category/all?q=${encodeURIComponent(q)}` : "#/category/all";
  return false;
}
function categorySearch(e, id) {
  e.preventDefault();
  const q = ($("#cat-q") && $("#cat-q").value.trim()) || "";
  location.hash = catHref(id, { q });
  return false;
}
function home() {
  setTitle("");
  state.routeSeq++;
  const ts = [...state.catalog.templates].sort((a, b) => b.unlocks - a.unlocks);
  const totalTpl = state.catalog.templates.length;
  const totalCat = state.catalog.categories.length;
  $("#app").innerHTML = `
  <section class="hero">
    <span class="eyebrow"><span class="dot"></span>设计师 AI 工作台 · ${totalCat} 个创作场景</span>
    <h1>把灵感变成<span class="grad">可复用的设计提示词</span></h1>
    <p class="hero-sub">主图、详情页、海报、包装、人像与空间……精选 AI 提示词模板，解锁即用，一键复制中英文提示词。</p>
    <form class="hero-search" onsubmit="return heroSearch(event)">
      <span class="search-ico">${ico("search")}</span>
      <input id="q" type="search" placeholder="搜索模板，如：主图 / 海报 / 包装" autocomplete="off">
      <button class="btn btn-primary" type="submit">搜索模板</button>
    </form>
    <div class="hero-points">
      <span>${ico("check")} ${totalTpl} 个模板持续更新</span>
      <span>${ico("check")} 单模板 10–50 积分解锁</span>
      <span>${ico("check")} 299 元永久订阅全站</span>
    </div>
  </section>
  <section class="section">
    <div class="section-head"><div><h2>按场景找模板</h2><p>覆盖 ${totalCat} 个高频设计场景，快速定位所需提示词</p></div></div>
    ${cats("all")}
  </section>
  <section class="section">
    <div class="section-head"><div><h2>热门模板</h2><p>设计师正在使用的提示词</p></div><a class="link-more" href="#/category/all">查看全部 ${ico("arrow")}</a></div>
    <div class="grid">${ts.map(card).join("") || emptyState("image", "暂无模板", "模板正在准备中，请稍后再来")}</div>
  </section>
  <section class="section">
    <div class="section-head center"><div><h2>选择适合你的方案</h2><p>按需购买积分包，或一次解锁全站</p></div></div>
    ${pricingHtml()}
  </section>
  <section class="cta-band">
    <div><h3>299 元永久解锁全站提示词</h3><p>一次开通，全站模板全部可用，并覆盖后续新增内容</p></div>
    <a class="btn btn-light btn-lg" href="#/pricing">查看方案 ${ico("arrow")}</a>
  </section>
  <section class="faq">${faqHtml()}</section>`;
}
function pricingHtml() {
  return `<div class="pricing">${state.catalog.plans
    .map((p) => {
      const hot = p.forever;
      return `<div class="plan ${hot ? "plan-hot" : ""}">
        ${hot ? '<span class="plan-badge">推荐 · 一次解锁全站</span>' : ""}
        <div class="plan-head"><h3>${esc(p.name)}</h3><p>${
          hot ? "适合高频使用 AI 的设计师，一次开通全站畅享" : "灵活补充积分，按需解锁单个模板"
        }</p></div>
        <div class="plan-price"><span class="cur">¥</span><strong>${p.price}</strong>${hot ? '<span class="per">/ 永久</span>' : ""}</div>
        <ul class="plan-feats">
          ${
            hot
              ? `<li>${ico("check")} 解锁全站全部提示词</li><li>${ico("check")} 后续新增模板同步覆盖</li><li>${ico("check")} 永久有效，无需续费</li>`
              : `<li>${ico("check")} 到账 ${p.points} 积分</li><li>${ico("check")} 单模板 10–50 积分解锁</li><li>${ico("check")} 解锁模板永久可见</li>`
          }
        </ul>
        <button class="btn ${hot ? "btn-light" : "btn-ghost"} btn-block" onclick="buy('${esc(p.id)}')">支付宝购买</button>
      </div>`;
    })
    .join("")}</div>`;
}
function faqHtml() {
  return `<h2>常见问题</h2>
    <div class="faq-item"><h3>积分怎么获得？</h3><p>购买积分包后自动到账：10 元 = 100 积分、30 元 = 350 积分、50 元 = 600 积分。</p></div>
    <div class="faq-item"><h3>解锁模板后有效期多久？</h3><p>单模板解锁后永久可见，可反复查看并一键复制中英文提示词。</p></div>
    <div class="faq-item"><h3>永久订阅和积分包有什么区别？</h3><p>永久订阅 299 元一次开通，解锁全站全部提示词并覆盖后续新增；积分包按需购买，用于单独解锁模板。</p></div>`;
}
function pricingPage() {
  setTitle("定价");
  state.routeSeq++;
  const u = state.user;
  $("#app").innerHTML = `
  <div class="page-head center">
    <span class="eyebrow small"><span class="dot"></span>定价</span>
    <h1>简单透明的价格</h1>
    <p>积分包按需解锁单模板，永久订阅一次解锁全站。</p>
    ${
      u
        ? `<div class="balance-banner">${ico("coin")} <span>当前${u.forever ? "已开通永久会员" : `积分余额 <strong>${u.points}</strong> 积分`}</span></div>`
        : ""
    }
  </div>
  ${pricingHtml()}
  <section class="faq">${faqHtml()}</section>`;
}
function category(id, q, sort) {
  state.routeSeq++;
  const found = state.catalog.categories.find((c) => c.id === id);
  const title = id === "all" ? "全部模板" : (found && found.name) || "模板";
  const sortKey = sort === "new" ? "new" : sort === "price" ? "price" : "hot";
  const kw = (q || "").trim().toLowerCase();
  let ts = state.catalog.templates.filter(
    (t) =>
      (id === "all" || t.cat === id) &&
      (!kw || `${t.title} ${t.catName} ${t.tool}`.toLowerCase().includes(kw)),
  );
  if (sortKey === "new") ts.sort((a, b) => b.id - a.id);
  else if (sortKey === "price") ts.sort((a, b) => a.points - b.points);
  else ts.sort((a, b) => b.unlocks - a.unlocks);
  setTitle(title);
  const sortLink = (key, label) =>
    `<a class="${sortKey === key ? "on" : ""}" href="${catHref(id, { sort: key === "hot" ? "" : key, q })}">${label}</a>`;
  $("#app").innerHTML = `
  <div class="page-head">
    <div>
      <span class="eyebrow small"><span class="dot"></span>模板库</span>
      <h1>${esc(title)}</h1>
      <p>共 ${ts.length} 个模板${kw ? `，搜索「${esc(q)}」` : ""}</p>
    </div>
    <form class="inline-search" onsubmit="return categorySearch(event,'${esc(id)}')">
      ${ico("search")}
      <input id="cat-q" value="${esc(q || "")}" placeholder="在模板中搜索" autocomplete="off">
      <button class="btn btn-dark btn-sm" type="submit">搜索</button>
    </form>
  </div>
  ${cats(id)}
  <div class="toolbar">
    <span class="muted small">排序</span>
    <div class="seg">${sortLink("hot", "热门")}${sortLink("new", "最新")}${sortLink("price", "价格")}</div>
    ${kw ? `<a class="clear-q" href="${catHref(id)}">清除搜索</a>` : ""}
  </div>
  <div class="grid">${
    ts.map(card).join("") ||
    emptyState("search", "没有找到相关模板", "换个关键词试试，或查看全部模板", `<a class="btn btn-primary btn-sm" href="#/category/all">查看全部模板</a>`)
  }</div>`;
}

/* ---------------- 模板详情 ---------------- */

// 适配的主流 AI 工具（kind：图像 / 视频，用于详情页展示与推荐标注）
const AI_TOOLS = [
  { name: "GPT-4o", kind: "图像", tone: "#10a37f", alias: ["gpt", "chatgpt", "openai"] },
  { name: "即梦 AI", kind: "图像", tone: "#5b5bf5", alias: ["即梦", "seedream", "seedance"] },
  { name: "Midjourney", kind: "图像", tone: "#3b5bdb", alias: ["midjourney"] },
  { name: "DALL·E 3", kind: "图像", tone: "#10a37f", alias: ["dall"] },
  { name: "Stable Diffusion", kind: "图像", tone: "#9333ea", alias: ["stable diffusion", "sd"] },
  { name: "通义万相", kind: "图像", tone: "#7c3aed", alias: ["通义", "万相", "wanx"] },
  { name: "Nano Banana", kind: "图像", tone: "#eab308", alias: ["nano banana", "gemini"] },
  { name: "FLUX", kind: "图像", tone: "#0ea5e9", alias: ["flux"] },
  { name: "可灵 Kling", kind: "视频", tone: "#111827", alias: ["可灵", "kling"] },
  { name: "Sora", kind: "视频", tone: "#0f172a", alias: ["sora"] },
  { name: "Runway", kind: "视频", tone: "#16a34a", alias: ["runway"] },
  { name: "海螺 AI", kind: "视频", tone: "#f97316", alias: ["海螺", "hailuo", "minimax"] },
  { name: "Vidu", kind: "视频", tone: "#06b6d4", alias: ["vidu"] },
  { name: "Luma", kind: "视频", tone: "#6366f1", alias: ["luma"] },
  { name: "Pika", kind: "视频", tone: "#ec4899", alias: ["pika"] },
];
function matchTool(tool) {
  const norm = String(tool || "").trim().toLowerCase();
  if (!norm) return null;
  return AI_TOOLS.find((x) => x.alias.some((a) => norm.includes(a) || a.includes(norm))) || null;
}
function aiCompatHtml(tool) {
  const primary = matchTool(tool);
  const custom = tool && !primary ? { name: tool, kind: "图像", tone: "#f97316" } : null;
  const chip = (x, isPrimary) =>
    `<span class="ai-tool${isPrimary ? " is-primary" : ""}"><i class="ai-dot" style="background:${safeColor(x.tone)}"></i>${esc(
      x.name,
    )}${isPrimary ? '<em class="ai-rec">推荐</em>' : ""}</span>`;
  const rows = ["图像", "视频"]
    .map((kind) => {
      const list = AI_TOOLS.filter((x) => x.kind === kind);
      if (primary && primary.kind === kind) list.sort((a, b) => (a === primary ? -1 : b === primary ? 1 : 0));
      const chips = [];
      if (kind === "图像" && custom) chips.push(chip(custom, true));
      chips.push(...list.map((x) => chip(x, x === primary)));
      return `<div class="ai-row"><span class="ai-row-label">${kind}</span><div class="ai-chips">${chips.join("")}</div></div>`;
    })
    .join("");
  const total = AI_TOOLS.length + (custom ? 1 : 0);
  return `<section class="ai-compat">
    <div class="ai-compat-head">
      <div><h3>${ico("sparkle")}适配主流 AI 工具</h3><p>一套提示词，多平台通用；复制后粘贴到对应工具即可生成</p></div>
      <span class="ai-count">${total}+ 模型</span>
    </div>
    ${rows}
    <p class="ai-compat-note">${ico("check")} 已按主流模型语法优化，标注「推荐」为当前模板的首选工具</p>
  </section>`;
}

async function detail(id) {
  const seq = ++state.routeSeq;
  $("#app").innerHTML = detailSkeleton();
  let t;
  try {
    t = await api("/api/templates/" + encodeURIComponent(id));
  } catch (e) {
    if (seq !== state.routeSeq) return;
    setTitle("模板不存在");
    $("#app").innerHTML = errorCard("模板不存在", e.message, '<a class="btn btn-ghost" href="#/">返回首页</a>');
    return;
  }
  if (seq !== state.routeSeq) return;
  state.detail = t;
  setTitle(t.title);
  const un = !t.locked;
  const u = state.user;
  const catLink = `#/category/${encodeURIComponent(t.cat)}`;
  const customTool = t.tool && !matchTool(t.tool);
  const statsHtml = `<div class="detail-media-meta">
      <div><strong id="stat-unlocks">${t.unlocks}</strong><span>人已解锁</span></div>
      <div><strong id="stat-favs">${t.favs}</strong><span>人收藏</span></div>
      <div><strong>${AI_TOOLS.length + (customTool ? 1 : 0)}+</strong><span>适配 AI 工具</span></div>
    </div>`;
  $("#app").innerHTML = `
  <nav class="breadcrumb">
    <a href="#/">首页</a>${ico("chev")}
    <a href="#/category/all">模板</a>${ico("chev")}
    <a href="${catLink}">${esc(t.catName)}</a>${ico("chev")}
    <span>${esc(t.title)}</span>
  </nav>
  <div class="detail">
    <div class="detail-media">
      ${coverHtml(t, "detail-cover")}
      ${statsHtml}
    </div>
    <div class="detail-main">
      <div class="detail-head">
        <div class="detail-tags">
          <a class="tag" href="${catLink}">${esc(t.catName)}</a>
          ${t.tool ? `<span class="tag tag-soft">${esc(t.tool)}</span>` : ""}
          ${un ? '<span class="tag tag-success">已解锁</span>' : '<span class="tag tag-warm">未解锁</span>'}
        </div>
        <button id="fav-btn" class="btn btn-ghost fav-btn ${t.favorited ? "active" : ""}" onclick="fav(${t.id})" aria-label="收藏模板">${ico(
          "heart",
          t.favorited ? "ico-fill" : "",
        )}<span>${t.favorited ? "已收藏" : "收藏"}</span></button>
      </div>
      <h1>${esc(t.title)}</h1>
      <p class="detail-sub">${
        un ? "提示词已解锁，可一键复制使用；解锁记录永久有效。" : "解锁后可见完整中英文提示词、参数建议与使用技巧，永久有效。"
      }</p>
      ${
        un
          ? `
        <section class="prompt-block">
          <div class="prompt-head"><h3>中文提示词</h3><button class="btn btn-dark btn-sm" onclick="copyText('zh',this)">${ico("copy")} 一键复制</button></div>
          <div class="prompt">${esc(t.promptZh)}</div>
        </section>
        <section class="prompt-block">
          <div class="prompt-head"><h3>英文提示词</h3><button class="btn btn-ghost btn-sm" onclick="copyText('en',this)">${ico("copy")} 复制英文</button></div>
          <div class="prompt">${t.promptEn ? esc(t.promptEn) : '<span class="muted">暂无英文提示词</span>'}</div>
        </section>
        <div class="info-grid">
          <div class="info-card"><h4>参数建议</h4><p>${esc(t.params) || "—"}</p></div>
          <div class="info-card"><h4>使用技巧</h4><p>${esc(t.tips) || "—"}</p></div>
        </div>`
          : `
        <div class="lock-panel">
          <div class="lock-icon">${ico("lock")}</div>
          <div class="lock-body"><h3>解锁完整提示词</h3><p>中英文提示词、参数建议与使用技巧，解锁后永久可见。</p></div>
          <div class="lock-price"><strong>${t.points}</strong><span>积分</span></div>
        </div>
        <div class="lock-actions">
          <button class="btn btn-primary btn-lg" onclick="unlock(${t.id})">${u ? `${ico("unlock")} 用积分解锁` : `${ico("user")} 登录后解锁`}</button>
          <a class="btn btn-ghost btn-lg" href="#/pricing">299 元永久订阅</a>
        </div>
        <p class="muted small">${
          u ? `当前积分 ${u.points}${u.forever ? " · 永久会员" : ""}，解锁后永久可见` : "登录后即可用积分或开通永久订阅解锁"
        }</p>`
      }
      ${aiCompatHtml(t.tool)}
    </div>
  </div>`;
}
function copyText(lang, btn) {
  const t = state.detail;
  if (!t) return;
  const text = lang === "zh" ? t.promptZh : t.promptEn;
  if (!text) return toast("暂无可复制内容");
  const done = () => {
    toast("已复制到剪贴板");
    if (btn) {
      const old = btn.innerHTML;
      btn.innerHTML = `${ico("check")} 已复制`;
      setTimeout(() => {
        btn.innerHTML = old;
      }, 1600);
    }
  };
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(text).then(done, () => toast("复制失败，请手动选择复制"));
  } else {
    toast("复制失败，请手动选择复制");
  }
}
async function fav(id) {
  if (!state.user) return (location.hash = "#/login");
  try {
    const r = await api("/api/templates/" + id + "/favorite", { method: "POST" });
    const u = state.user;
    u.favs = r.favorited ? [...new Set([...(u.favs || []), id])] : (u.favs || []).filter((x) => x !== id);
    const t = state.catalog.templates.find((x) => x.id === id);
    if (t) t.favs = r.favs;
    if (state.detail && state.detail.id === id) {
      state.detail.favorited = r.favorited;
      state.detail.favs = r.favs;
    }
    const btn = $("#fav-btn");
    if (btn) {
      btn.classList.toggle("active", r.favorited);
      btn.innerHTML = `${ico("heart", r.favorited ? "ico-fill" : "")}<span>${r.favorited ? "已收藏" : "收藏"}</span>`;
    }
    const favStat = $("#stat-favs");
    if (favStat) favStat.textContent = r.favs;
    toast(r.favorited ? "已收藏" : "已取消收藏");
    if (!location.hash.startsWith("#/template/")) route();
  } catch (e) {
    if (e.status === 401) return (location.hash = "#/login");
    toast(e.message);
  }
}
async function unlock(id) {
  if (!state.user) return (location.hash = "#/login");
  try {
    const r = await api("/api/templates/" + id + "/unlock", { method: "POST" });
    state.user = r.user;
    const item = state.catalog.templates.find((x) => x.id === id);
    if (item && !r.already) item.unlocks++;
    authbar();
    toast(r.already ? "已解锁" : "解锁成功");
    detail(id);
  } catch (e) {
    if (e.status === 401) return (location.hash = "#/login");
    if (e.status === 402) {
      toast("积分不足，先充值");
      return (location.hash = "#/pricing");
    }
    toast(e.message);
  }
}
async function buy(pid) {
  if (!state.user) return (location.hash = "#/login");
  const channel = /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent) ? "wap" : "page";
  try {
    const r = await api("/api/orders", { method: "POST", body: { planId: pid, channel } });
    toast("正在跳转支付宝…");
    location.href = r.payUrl;
  } catch (e) {
    if (e.status === 401) return (location.hash = "#/login");
    toast(e.message);
  }
}

/* ---------------- 登录 ---------------- */

function login() {
  setTitle("登录");
  clearInterval(state.codeTimer);
  state.routeSeq++;
  $("#app").innerHTML = `
  <div class="auth-wrap">
    <div class="auth-card">
      <div class="auth-side">
        <div class="auth-brand"><img class="logo-mark" src="logo.png" alt="" width="43" height="40"><span>Luna<b>Sol</b></span></div>
        <h2>设计师的 AI<br>提示词工作台</h2>
        <p>解锁即用的中英文提示词模板，覆盖电商、海报、包装、人像等 12 个设计场景。</p>
        <ul class="auth-points">
          <li>${ico("check")} 邮箱验证码登录，无需密码</li>
          <li>${ico("check")} 未注册邮箱自动创建账号</li>
          <li>${ico("check")} 积分、解锁与收藏云端同步</li>
        </ul>
      </div>
      <div class="auth-form-panel">
        <h1>登录 / 注册</h1>
        <p class="auth-sub">使用邮箱验证码进入 LunaSol</p>
        <form onsubmit="return doLogin(event)" novalidate>
          <label class="field"><span>邮箱</span>
            <div class="input-wrap">${ico("mail")}<input id="email" type="email" inputmode="email" autocomplete="email" required placeholder="name@example.com" value="${esc(
              state.lastEmail,
            )}"></div>
          </label>
          <label class="field"><span>验证码</span>
            <div class="code-row">
              <div class="input-wrap">${ico("shield")}<input id="code" inputmode="numeric" autocomplete="one-time-code" maxlength="6" required placeholder="6 位验证码"></div>
              <button type="button" id="sendcode" class="btn btn-ghost send-code" onclick="sendCode()">获取验证码</button>
            </div>
          </label>
          <button id="login-btn" class="btn btn-primary btn-lg btn-block" type="submit">登录 / 注册</button>
        </form>
        <p class="auth-note">${ico("lock")} 验证码 10 分钟内有效，仅可使用一次</p>
      </div>
    </div>
  </div>`;
}
async function sendCode() {
  const email = ($("#email") && $("#email").value.trim()) || "";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return toast("请输入正确的邮箱");
  const btn = $("#sendcode");
  if (!btn || btn.disabled) return;
  btn.disabled = true;
  btn.textContent = "发送中…";
  try {
    const r = await api("/api/auth/email-code", { method: "POST", body: { email } });
    state.lastEmail = email;
    toast("验证码已发送，请查收邮箱");
    let n = r.cooldown || 60;
    btn.textContent = n + "s";
    clearInterval(state.codeTimer);
    state.codeTimer = setInterval(() => {
      n--;
      if (n <= 0) {
        clearInterval(state.codeTimer);
        btn.disabled = false;
        btn.textContent = "获取验证码";
      } else {
        btn.textContent = n + "s";
      }
    }, 1000);
  } catch (e) {
    btn.disabled = false;
    btn.textContent = "获取验证码";
    toast(e.message);
  }
}
async function doLogin(e) {
  e.preventDefault();
  const email = ($("#email") && $("#email").value.trim()) || "";
  const code = ($("#code") && $("#code").value.trim()) || "";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    toast("请输入正确的邮箱");
    return false;
  }
  if (!/^\d{6}$/.test(code)) {
    toast("请输入 6 位验证码");
    return false;
  }
  const btn = $("#login-btn");
  if (btn) {
    btn.disabled = true;
    btn.textContent = "登录中…";
  }
  try {
    const r = await api("/api/auth/verify", { method: "POST", body: { email, code } });
    state.token = r.token;
    localStorage.setItem("ls_token", r.token);
    state.user = r.user;
    state.lastEmail = "";
    authbar();
    toast("登录成功");
    location.hash = "#/me";
  } catch (err) {
    if (btn) {
      btn.disabled = false;
      btn.textContent = "登录 / 注册";
    }
    toast(err.message);
  }
  return false;
}
async function logout() {
  try {
    await api("/api/auth/logout", { method: "POST" });
  } catch {
    /* 忽略退出失败 */
  }
  clearAuth();
  authbar();
  toast("已退出");
  location.hash = "#/";
}

/* ---------------- 个人中心 ---------------- */

async function me(orderId) {
  const seq = ++state.routeSeq;
  setTitle("个人中心");
  clearInterval(state.pollTimer);
  if (!state.user) return (location.hash = "#/login");
  $("#app").innerHTML = loadingBlock("加载个人中心…");
  try {
    const r = await api("/api/me");
    state.user = r.user;
  } catch (e) {
    if (seq !== state.routeSeq) return;
    if (e.status === 401 || !state.user) return (location.hash = "#/login");
    toast(e.message);
  }
  if (seq !== state.routeSeq) return;
  authbar();
  const u = state.user;
  if (!u) return (location.hash = "#/login");
  const ts = state.catalog.templates;
  const unlockedTs = ts.filter((t) => unlocked(t));
  const favTs = ts.filter((t) => (u.favs || []).includes(t.id));
  const orders = u.orders || [];
  const initial = (u.email || "?").slice(0, 1).toUpperCase();
  const orderRows = orders
    .map(
      (o) =>
        `<tr><td class="mono">${esc(o.id)}</td><td>${esc(o.name)}</td><td>¥${esc(o.price)}</td><td>${statusBadge(
          o.status,
        )}</td><td class="muted">${esc(o.time)}</td></tr>`,
    )
    .join("");
  $("#app").innerHTML = `
  <div class="profile-card">
    <div class="profile-main">
      <div class="avatar avatar-lg">${esc(initial)}</div>
      <div>
        <div class="profile-email">${esc(u.email)}</div>
        <div class="profile-tags">
          ${u.forever ? '<span class="tag tag-dark">永久会员</span>' : '<span class="tag">普通用户</span>'}
          ${u.isAdmin ? '<span class="tag tag-success">管理员</span>' : ""}
        </div>
      </div>
    </div>
    <div class="profile-balance">
      <span>${u.forever ? "会员状态" : "积分余额"}</span><strong>${u.forever ? "永久会员" : u.points}</strong>${
        u.forever ? "" : "<small>积分</small>"
      }
    </div>
    <div class="profile-actions">
      <a class="btn btn-primary" href="#/pricing">${u.forever ? "查看方案" : "充值 / 订阅"}</a>
      <button class="btn btn-ghost" onclick="logout()">${ico("logout")} 退出登录</button>
    </div>
  </div>
  ${orderId ? `<p class="notice" id="order-status">正在确认订单 ${esc(orderId)} 的支付结果…</p>` : ""}
  <section class="section">
    <div class="section-head"><div><h2>已解锁</h2><p>${unlockedTs.length} 个模板</p></div></div>
    ${
      unlockedTs.length
        ? `<div class="grid">${unlockedTs.map(card).join("")}</div>`
        : emptyState("box", "还没有解锁模板", "浏览模板库，用积分解锁喜欢的提示词", '<a class="btn btn-primary btn-sm" href="#/category/all">去逛模板</a>')
    }
  </section>
  <section class="section">
    <div class="section-head"><div><h2>我的收藏</h2><p>${favTs.length} 个模板</p></div></div>
    ${
      favTs.length
        ? `<div class="grid">${favTs.map(card).join("")}</div>`
        : emptyState("heart", "还没有收藏", "在模板详情页点击收藏，方便下次快速找到", '<a class="btn btn-ghost btn-sm" href="#/category/all">发现模板</a>')
    }
  </section>
  <section class="section">
    <div class="section-head"><div><h2>订单记录</h2><p>共 ${orders.length} 笔</p></div></div>
    ${
      orders.length
        ? `<div class="card-table"><div class="table-wrap"><table>
            <thead><tr><th>订单号</th><th>商品</th><th>金额</th><th>状态</th><th>时间</th></tr></thead>
            <tbody>${orderRows}</tbody>
          </table></div></div>`
        : emptyState("clock", "暂无订单", "购买积分包或永久订阅后，订单会显示在这里")
    }
  </section>`;
  if (orderId) {
    const o = orders.find((x) => x.id === orderId);
    const notice = $("#order-status");
    if (!notice) return;
    if (o && o.status === "paid") notice.textContent = "支付成功，积分 / 会员已到账";
    else if (o && o.status === "closed") notice.textContent = "订单已关闭，如有疑问请联系客服";
    else if (o && o.status === "pending") startOrderPoll(orderId);
    else notice.textContent = "支付结果以实际到账为准，请稍后刷新";
  }
}
function startOrderPoll(id) {
  let tries = 0;
  const tick = async () => {
    tries++;
    try {
      const o = await api("/api/orders/" + encodeURIComponent(id));
      if (o.status === "paid") {
        clearInterval(state.pollTimer);
        const r = await api("/api/me");
        state.user = r.user;
        authbar();
        toast("支付成功，已到账");
        if (location.hash.startsWith("#/me")) location.hash = "#/me";
        else route();
        return;
      }
      if (o.status === "closed") {
        clearInterval(state.pollTimer);
        const el = $("#order-status");
        if (el) el.textContent = "订单已关闭，如有疑问请联系客服";
        return;
      }
      if (tries >= 12) {
        clearInterval(state.pollTimer);
        const el = $("#order-status");
        if (el) el.textContent = "支付结果确认中，请稍后刷新页面查看";
      }
    } catch {
      if (tries >= 12) clearInterval(state.pollTimer);
    }
  };
  state.pollTimer = setInterval(tick, 1500);
  setTimeout(tick, 1200);
}

/* ---------------- 后台管理 ---------------- */

function adminNotice(msg) {
  setTitle("后台管理");
  state.routeSeq++;
  $("#app").innerHTML = `<div class="empty-card"><div class="empty-icon">${ico("shield")}</div><h2>后台管理</h2><p>${esc(
    msg,
  )}</p><a class="btn btn-primary" href="#/login">用管理员邮箱登录</a></div>`;
}
async function admin() {
  const seq = ++state.routeSeq;
  setTitle("后台管理");
  if (!state.user) return adminNotice("请先使用管理员邮箱登录");
  if (!state.user.isAdmin) return adminNotice(`当前账号（${state.user.email}）无管理员权限`);
  $("#app").innerHTML = loadingBlock("加载后台数据…");
  try {
    const [tplRes, catRes, ordRes, catalog] = await Promise.all([
      api("/api/admin/templates"),
      api("/api/admin/categories"),
      api("/api/admin/orders"),
      api("/api/catalog"),
    ]);
    if (seq !== state.routeSeq) return;
    state.catalog = catalog;
    state.admin = {
      templates: tplRes.templates,
      categories: catRes.categories,
      orders: ordRes.orders,
      editingTpl: null,
      editingCat: null,
    };
    renderAdmin();
  } catch (e) {
    if (seq !== state.routeSeq) return;
    if (e.status === 401) return (location.hash = "#/login");
    $("#app").innerHTML = errorCard("加载失败", e.message, '<button class="btn btn-ghost" onclick="admin()">重试</button>');
  }
}
function renderAdmin() {
  const { templates, categories, orders } = state.admin;
  const catOpts = categories.map((c) => `<option value="${esc(c.id)}">${esc(c.name)}</option>`).join("");
  const paidCount = orders.filter((o) => o.status === "paid").length;
  const totalUnlocks = templates.reduce((s, t) => s + (t.unlocks || 0), 0);
  const tplRows = templates
    .map(
      (t) =>
        `<tr>
          <td class="mono">#${t.id}</td>
          <td>${esc(t.title)}</td>
          <td>${esc(t.catName)}</td>
          <td>${t.points}</td>
          <td>${t.unlocks}</td>
          <td>${t.favs}</td>
          <td><div class="admin-actions"><button class="btn btn-ghost btn-xs" onclick="editTpl(${t.id})">编辑</button><button class="btn btn-ghost btn-xs" onclick="delTpl(${t.id})">删除</button></div></td>
        </tr>`,
    )
    .join("");
  const catRows = categories
    .map(
      (c) =>
        `<tr>
          <td class="mono">${esc(c.id)}</td>
          <td>${esc(c.icon)} ${esc(c.name)}</td>
          <td><span class="status" style="background:${safeColor(c.color)};color:#fff">${esc(c.color)}</span></td>
          <td>${c.sortOrder}</td>
          <td>${c.templateCount}</td>
          <td><div class="admin-actions"><button class="btn btn-ghost btn-xs" onclick="editCat('${esc(
            c.id,
          )}')">编辑</button><button class="btn btn-ghost btn-xs" onclick="delCat('${esc(c.id)}')">删除</button></div></td>
        </tr>`,
    )
    .join("");
  const orderRows = orders
    .map(
      (o) =>
        `<tr>
          <td class="mono">${esc(o.id)}</td>
          <td>${esc(o.email)}</td>
          <td>${esc(o.name)}</td>
          <td>¥${esc(o.price)}</td>
          <td>${statusBadge(o.status)}</td>
          <td class="muted">${esc(o.time)}</td>
        </tr>`,
    )
    .join("");
  $("#app").innerHTML = `
  <div class="page-head">
    <div><span class="eyebrow small"><span class="dot"></span>Admin</span><h1>后台管理</h1><p>管理员 ${esc(
      state.user.email,
    )} · 模板内容、分类与订单管理</p></div>
  </div>
  <div class="stat-grid">
    <div class="stat-card"><span>模板总数</span><strong>${templates.length}</strong></div>
    <div class="stat-card"><span>分类总数</span><strong>${categories.length}</strong></div>
    <div class="stat-card"><span>订单总数</span><strong>${orders.length}</strong><small>已支付 ${paidCount} 笔</small></div>
    <div class="stat-card"><span>累计解锁</span><strong>${totalUnlocks}</strong></div>
  </div>

  <section class="section" style="margin-top:32px">
    <div class="section-head"><div><h2>模板管理</h2><p>新增或编辑模板内容、积分价格与封面图</p></div></div>
    <form class="panel" onsubmit="return saveTpl(event)">
      <div class="panel-head"><div><h3 id="tpl-form-title">新增模板</h3><p>封面图支持外部 URL 或随前端放置的站内相对路径，可留空使用图标封面</p></div></div>
      <input type="hidden" id="tid" value="">
      <div class="form-grid">
        <label class="field span-2"><span>标题</span><input id="t-title" required placeholder="例如：电商主图 · 高转化模板" maxlength="100"></label>
        <label class="field"><span>分类</span><select id="t-cat">${catOpts}</select></label>
        <label class="field"><span>适用工具</span><input id="t-tool" placeholder="如：即梦 / Midjourney" maxlength="40"></label>
        <label class="field"><span>积分价格（10–50）</span><input id="t-points" type="number" min="10" max="50" value="20" required placeholder="10–50"></label>
        <label class="field"><span>封面图 URL / 站内路径</span><input id="t-cover" placeholder="可留空" maxlength="500"></label>
        <label class="field span-2"><span>中文提示词</span><textarea id="t-zh" required rows="4" placeholder="填写中文提示词"></textarea></label>
        <label class="field span-2"><span>英文提示词</span><textarea id="t-en" rows="4" placeholder="填写英文提示词"></textarea></label>
        <label class="field"><span>参数建议</span><input id="t-params" placeholder="如：比例 3:4 / 写实风格" maxlength="5000"></label>
        <label class="field"><span>使用技巧</span><input id="t-tips" placeholder="填写使用技巧" maxlength="5000"></label>
      </div>
      <div class="form-actions">
        <button class="btn btn-primary" type="submit">保存模板</button>
        <button type="button" class="btn btn-ghost" onclick="resetTplForm()">清空</button>
      </div>
    </form>
    <div class="admin-table-wrap"><div class="table-wrap"><table>
      <thead><tr><th>ID</th><th>标题</th><th>分类</th><th>积分</th><th>解锁</th><th>收藏</th><th>操作</th></tr></thead>
      <tbody>${tplRows || '<tr><td colspan="7" class="muted">暂无模板</td></tr>'}</tbody>
    </table></div></div>
  </section>

  <section class="section">
    <div class="section-head"><div><h2>分类管理</h2><p>维护分类名称、图标、颜色与排序；有模板的分类不可删除</p></div></div>
    <form class="panel" onsubmit="return saveCat(event)">
      <div class="panel-head"><div><h3 id="cat-form-title">新增分类</h3><p>分类标识用于模板归类，创建后不可修改</p></div></div>
      <div class="form-grid">
        <label class="field"><span>分类标识（小写字母 / 数字 / -）</span><input id="c-id" placeholder="如：poster" maxlength="32"></label>
        <label class="field"><span>分类名称</span><input id="c-name" required placeholder="如：海报设计" maxlength="30"></label>
        <label class="field"><span>图标（emoji）</span><input id="c-icon" placeholder="如：🎨" maxlength="16"></label>
        <label class="field"><span>颜色（十六进制）</span><input id="c-color" placeholder="如：#f59e0b" maxlength="16"></label>
        <label class="field"><span>排序（可留空）</span><input id="c-sort" type="number" min="0" max="9999" placeholder="数字越小越靠前"></label>
      </div>
      <div class="form-actions">
        <button class="btn btn-primary" type="submit">保存分类</button>
        <button type="button" class="btn btn-ghost" onclick="resetCatForm()">清空</button>
      </div>
    </form>
    <div class="admin-table-wrap"><div class="table-wrap"><table>
      <thead><tr><th>标识</th><th>名称</th><th>颜色</th><th>排序</th><th>模板数</th><th>操作</th></tr></thead>
      <tbody>${catRows || '<tr><td colspan="6" class="muted">暂无分类</td></tr>'}</tbody>
    </table></div></div>
  </section>

  <section class="section">
    <div class="section-head"><div><h2>订单查看</h2><p>最近 ${orders.length} 笔订单及支付状态</p></div></div>
    <div class="admin-table-wrap"><div class="table-wrap"><table>
      <thead><tr><th>订单号</th><th>用户</th><th>商品</th><th>金额</th><th>状态</th><th>时间</th></tr></thead>
      <tbody>${orderRows || '<tr><td colspan="6" class="muted">暂无订单</td></tr>'}</tbody>
    </table></div></div>
  </section>`;
}
function resetTplForm() {
  $("#tid").value = "";
  $("#t-title").value = "";
  $("#t-tool").value = "";
  $("#t-points").value = "20";
  $("#t-cover").value = "";
  $("#t-zh").value = "";
  $("#t-en").value = "";
  $("#t-params").value = "";
  $("#t-tips").value = "";
  if (state.admin) state.admin.editingTpl = null;
  const title = $("#tpl-form-title");
  if (title) title.textContent = "新增模板";
}
function editTpl(id) {
  const t = state.admin.templates.find((x) => x.id === id);
  if (!t) return;
  state.admin.editingTpl = id;
  $("#tpl-form-title").textContent = `编辑模板 #${id}`;
  $("#tid").value = String(id);
  $("#t-title").value = t.title;
  $("#t-cat").value = t.cat;
  $("#t-tool").value = t.tool;
  $("#t-points").value = t.points;
  $("#t-cover").value = t.cover;
  $("#t-zh").value = t.promptZh;
  $("#t-en").value = t.promptEn;
  $("#t-params").value = t.params;
  $("#t-tips").value = t.tips;
  $("#tid").scrollIntoView({ behavior: "smooth", block: "center" });
}
async function saveTpl(e) {
  e.preventDefault();
  const id = $("#tid").value;
  const body = {
    title: $("#t-title").value,
    cat: $("#t-cat").value,
    tool: $("#t-tool").value,
    points: Number($("#t-points").value),
    cover: $("#t-cover").value,
    promptZh: $("#t-zh").value,
    promptEn: $("#t-en").value,
    params: $("#t-params").value,
    tips: $("#t-tips").value,
  };
  try {
    if (id) await api("/api/admin/templates/" + id, { method: "PUT", body });
    else await api("/api/admin/templates", { method: "POST", body });
    toast("模板已保存");
    admin();
  } catch (err) {
    toast(err.message);
  }
  return false;
}
async function delTpl(id) {
  if (!confirm("确认删除该模板？用户已解锁记录也会一并删除。")) return;
  try {
    await api("/api/admin/templates/" + id, { method: "DELETE" });
    toast("已删除");
    admin();
  } catch (err) {
    if (err.status === 401) return (location.hash = "#/login");
    toast(err.message);
  }
}
function resetCatForm() {
  if (!state.admin) return;
  state.admin.editingCat = null;
  $("#cat-form-title").textContent = "新增分类";
  $("#c-id").disabled = false;
  $("#c-id").value = "";
  $("#c-name").value = "";
  $("#c-icon").value = "";
  $("#c-color").value = "";
  $("#c-sort").value = "";
}
function editCat(id) {
  const c = state.admin.categories.find((x) => x.id === id);
  if (!c) return;
  state.admin.editingCat = id;
  $("#cat-form-title").textContent = `编辑分类 #${id}`;
  $("#c-id").value = c.id;
  $("#c-id").disabled = true;
  $("#c-name").value = c.name;
  $("#c-icon").value = c.icon;
  $("#c-color").value = c.color;
  $("#c-sort").value = c.sortOrder;
  $("#c-id").scrollIntoView({ behavior: "smooth", block: "center" });
}
async function saveCat(e) {
  e.preventDefault();
  const editing = state.admin && state.admin.editingCat;
  const body = {
    id: $("#c-id").value,
    name: $("#c-name").value,
    icon: $("#c-icon").value,
    color: $("#c-color").value,
    sortOrder: $("#c-sort").value === "" ? undefined : Number($("#c-sort").value),
  };
  try {
    if (editing) await api("/api/admin/categories/" + encodeURIComponent(editing), { method: "PUT", body });
    else await api("/api/admin/categories", { method: "POST", body });
    toast("分类已保存");
    admin();
  } catch (err) {
    toast(err.message);
  }
  return false;
}
async function delCat(id) {
  if (!confirm("确认删除该分类？")) return;
  try {
    await api("/api/admin/categories/" + encodeURIComponent(id), { method: "DELETE" });
    toast("已删除");
    admin();
  } catch (err) {
    if (err.status === 401) return (location.hash = "#/login");
    toast(err.message);
  }
}

async function route() {
  if (!state.ready) return;
  clearInterval(state.pollTimer);
  if (!location.hash.startsWith("#/login")) {
    clearInterval(state.codeTimer);
    state.codeTimer = null;
  }
  closeMenu();
  authbar();
  const h = location.hash.slice(2) || "";
  const [path, qs] = h.split("?");
  const q = new URLSearchParams(qs || "");
  const seg = path.split("/");
  if (seg[0] === "category") category(decodeURIComponent(seg[1] || "all"), q.get("q") || "", q.get("sort") || "hot");
  else if (seg[0] === "template") detail(seg[1]);
  else if (seg[0] === "pricing") pricingPage();
  else if (seg[0] === "login") login();
  else if (seg[0] === "me") me(q.get("order") || "");
  else if (seg[0] === "admin") admin();
  else home();
  scrollTo(0, 0);
}

async function boot() {
  $("#app").innerHTML = `<div class="boot-loading"><span class="spinner"></span><p>正在加载 LunaSol…</p></div>`;
  try {
    const [catalog, meRes] = await Promise.all([
      api("/api/catalog"),
      state.token ? api("/api/me").catch(() => null) : Promise.resolve(null),
    ]);
    state.catalog = catalog;
    if (meRes && meRes.user) state.user = meRes.user;
    state.ready = true;
  } catch (e) {
    $("#app").innerHTML = errorCard("暂时无法连接服务", e.message, '<button class="btn btn-primary" onclick="boot()">重新加载</button>');
    return;
  }
  route();
}

addEventListener("hashchange", route);
document.addEventListener("click", (e) => {
  const a = e.target && e.target.closest ? e.target.closest(".nav a") : null;
  if (a) closeMenu();
});
boot();
