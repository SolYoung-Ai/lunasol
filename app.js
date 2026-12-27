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
  loginNext: "",
  loginMode: "",
  resetNext: "",
  registerNext: "",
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
  refresh: '<path d="M20 11a8 8 0 1 0-2.4 5.8"/><path d="M20 5v6h-6"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  edit: '<path d="M4 20h4L18.5 9.5l-4-4L4 16v4z"/><path d="m13.5 6.5 4 4"/>',
  expand: '<path d="M15 3h6v6"/><path d="M9 21H3v-6"/><path d="M21 3l-7 7"/><path d="M3 21l7-7"/>',
  scroll: '<rect x="7" y="3" width="10" height="18" rx="5"/><path d="M12 7v3"/><path d="M12 10l-1.5-1.5M12 10l1.5-1.5"/>',
  trash: '<path d="M4 7h16"/><path d="M9 7V5h6v2"/><path d="M6.5 7l1 12h9l1-12"/>',
  upload: '<path d="M12 16V4"/><path d="m7.5 8.5 4.5-4.5 4.5 4.5"/><path d="M5 20h14"/>',
  eye: '<path d="M2.5 12S6 6 12 6s9.5 6 9.5 6-3.5 6-9.5 6-9.5-6-9.5-6z"/><circle cx="12" cy="12" r="2.6"/>',
  eyeOff: '<path d="M3 3l18 18"/><path d="M10.6 10.6a2 2 0 0 0 2.8 2.8"/><path d="M9.7 5.2A9.8 9.8 0 0 1 12 5c5.5 0 9 7 9 7a12 12 0 0 1-2.4 3.2"/><path d="M6.5 6.5C3.8 8.2 2.5 12 2.5 12c.7 1.6 3.3 5.8 7.3 6.7"/>',
  share: '<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.6 13.5 6.8 4M15.4 6.5l-6.8 4"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5"/><circle cx="12" cy="7.8" r=".7" fill="currentColor" stroke="none"/>',
  cloud: '<path d="M7 18h10a4 4 0 0 0 .6-7.96A6 6 0 0 0 6 9.6 4.5 4.5 0 0 0 7 18z"/>',
  alert: '<circle cx="12" cy="12" r="9"/><path d="M12 7.6v5.2"/><circle cx="12" cy="16.4" r=".8" fill="currentColor" stroke="none"/>',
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
// type: "ok" 成功（绿勾）/ "err" 错误（红叹号）/ "warn" 提醒（黄叹号）/ "info" 中性信息
// 错误必须是错误图标与颜色，不能复用成功样式的对勾，否则用户会误解
const TOAST_TYPES = {
  ok: { icon: "check", role: "status", ttl: 2600 },
  err: { icon: "alert", role: "alert", ttl: 3200 },
  warn: { icon: "alert", role: "status", ttl: 2800 },
  info: { icon: "info", role: "status", ttl: 2600 },
};
function toast(m, type = "info") {
  document.querySelectorAll(".toast").forEach((el) => el.remove());
  const kind = TOAST_TYPES[type] ? type : "info";
  const cfg = TOAST_TYPES[kind];
  const t = document.createElement("div");
  t.className = `toast toast-${kind}`;
  t.setAttribute("role", cfg.role);
  t.setAttribute("aria-live", cfg.role === "alert" ? "assertive" : "polite");
  t.innerHTML = `${ico(cfg.icon)}<span>${esc(m)}</span>`;
  document.body.append(t);
  setTimeout(() => t.remove(), cfg.ttl);
}
function clearAuth() {
  state.token = "";
  state.user = null;
  localStorage.removeItem("ls_token");
}
// 登录页地址：带上 next，登录成功后自动回到来源页（仅允许站内 hash 路由）
function safeNext(raw) {
  const s = String(raw || "");
  if (!s || s.length > 300) return "";
  if (!/^#\/[A-Za-z0-9/_\-.?=&%]*$/.test(s)) return "";
  if (s.startsWith("#/login")) return "";
  return s;
}
function loginHref(next) {
  const el = typeof location !== "undefined" ? location.hash : "";
  const target = safeNext(next || (el && el !== "#/" ? el : ""));
  return target ? `#/login?next=${encodeURIComponent(target)}` : "#/login";
}
function goLogin(next) {
  location.hash = loginHref(next);
}

async function api(path, opts = {}) {
  const headers = {};
  const isForm = typeof FormData !== "undefined" && opts.body instanceof FormData;
  if (opts.body !== undefined && !isForm) headers["Content-Type"] = "application/json";
  if (state.token) headers.Authorization = "Bearer " + state.token;
  let res;
  try {
    res = await fetch(API + path, {
      method: opts.method || "GET",
      headers,
      body: opts.body === undefined ? undefined : isForm ? opts.body : JSON.stringify(opts.body),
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
// 用户名：设置了昵称优先显示昵称，否则回退为邮箱
function displayName(u) {
  return (u && (u.nickname || u.email)) || "";
}
// 头像内容：上传过头像则显示图片，否则显示邮箱首字母
function avatarInner(u) {
  const src = mediaUrl(u && u.avatar);
  if (src) return `<img src="${esc(src)}" alt="">`;
  return esc(((u && u.email) || "?").slice(0, 1).toUpperCase());
}
function updateNav() {
  const h = location.hash.slice(2) || "";
  const seg = h.split("?")[0].split("/");
  let key = "home";
  if (seg[0] === "category" || seg[0] === "template") key = "templates";
  else if (seg[0] === "pricing") key = "pricing";
  else if (seg[0] === "me" || seg[0] === "account") key = "me";
  else if (seg[0] === "admin") key = "admin";
  else if (seg[0] === "about") key = "about";
  else if (seg[0] === "replace") key = "replace";
  document.querySelectorAll(".nav a[data-nav]").forEach((a) => {
    a.classList.toggle("active", a.dataset.nav === key);
  });
  // 「关于」是独立页面：隐藏主站导航，页头只保留独立页标识与返回工作台入口
  document.body.classList.toggle("page-about", key === "about");
}
function authbar() {
  const u = state.user;
  const adminLink = $("#nav-admin");
  if (adminLink) adminLink.style.display = u && u.isAdmin ? "" : "none";
  const bar = $("#authbar");
  if (bar) {
    bar.innerHTML = u
      ? `<a class="user-chip" href="#/me" title="${esc(u.email)}"><span class="avatar">${avatarInner(u)}</span><span class="user-meta"><span class="user-email">${esc(
          displayName(u),
        )}</span><span class="user-sub">${u.forever ? "永久会员" : u.points + " 积分"}</span></span></a>`
      : `<a class="btn btn-dark btn-sm" href="${esc(loginHref())}">登录</a>`;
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
// 封面比例：不同分类推荐不同比例（主图 1:1、海报 3:4 等），后台可自选任意比例或按原图展示
const RATIO_PRESETS = [
  ["1:1", "1:1 方图"],
  ["3:4", "3:4 竖图"],
  ["4:3", "4:3 横图"],
  ["4:5", "4:5 竖图"],
  ["5:4", "5:4 横图"],
  ["2:3", "2:3 竖图"],
  ["3:2", "3:2 横图"],
  ["9:16", "9:16 竖屏"],
  ["16:9", "16:9 横屏"],
];
const CATEGORY_RATIOS = {
  ecommerce: "1:1",
  detail: "3:4",
  poster: "3:4",
  packaging: "1:1",
  logo: "1:1",
  social: "3:4",
  retouch: "1:1",
};
const DEFAULT_RATIO = "3:4";
function normalizeRatio(r) {
  const m = /^([1-9]\d?)[:／/]([1-9]\d?)$/.exec(String(r || "").trim());
  return m ? `${m[1]}:${m[2]}` : "";
}
function ratioToCss(r) {
  const m = /^([1-9]\d?):([1-9]\d?)$/.exec(normalizeRatio(r));
  return m ? `${m[1]} / ${m[2]}` : "";
}
function ratioLabel(r) {
  return normalizeRatio(r) || "原图";
}
function catRecommendedRatio(catId) {
  return CATEGORY_RATIOS[catId] || DEFAULT_RATIO;
}
function ratioHintText(catId) {
  const c = (state.catalog.categories || []).find((x) => x.id === catId);
  return `${c ? c.name + " 建议 " : "建议 "}${catRecommendedRatio(catId)}`;
}
function gcd(a, b) {
  a = Math.abs(a);
  b = Math.abs(b);
  while (b) {
    const t = a % b;
    a = b;
    b = t;
  }
  return a || 1;
}
function detectRatio(w, h) {
  const r = w / h;
  let best = "";
  let diff = Infinity;
  RATIO_PRESETS.forEach(([label]) => {
    const [a, b] = label.split(":").map(Number);
    const base = a / b;
    const d = Math.abs(r - base) / base;
    if (d < diff) {
      diff = d;
      best = label;
    }
  });
  return diff <= 0.02 ? best : "";
}
// 后台从图床接口上传的图片存为站内相对路径（/api/media/…），展示时拼上 API 域名
function mediaUrl(u) {
  const s = String(u || "").trim();
  return s.startsWith("/api/media/") ? API + s : s;
}
// 封面留空时：自动取模板前 4 张条目图拼成 2×2 封面
function collageImagesFromItems(items) {
  const out = [];
  for (const it of items || []) {
    const s = String((it && it.image) || "").trim();
    if (s && !out.includes(s)) out.push(s);
    if (out.length >= 4) break;
  }
  return out;
}
function collageImages(t) {
  if (!t || String(t.cover || "").trim()) return [];
  const cand = Array.isArray(t.previewImages) && t.previewImages.length ? t.previewImages : Array.isArray(t.items) ? t.items.map((x) => x && x.image) : [];
  return collageImagesFromItems(cand.map((image) => ({ image })));
}
function collageHtml(imgs) {
  const list = (imgs || []).slice(0, 4);
  if (!list.length) return "";
  return `<div class="collage collage-${list.length}">${list
    .map((x) => `<img src="${esc(mediaUrl(x))}" alt="" loading="lazy" draggable="false">`)
    .join("")}</div>`;
}
function coverHtml(t, extra = "") {
  const src = mediaUrl(t.cover);
  const css = ratioToCss(t.ratio);
  const auto = !css && !!src;
  const imgs = src ? [] : collageImages(t);
  let inner;
  let cls = `cover ${extra}`;
  if (src) {
    inner = `<img src="${esc(src)}" alt="${esc(t.title)}" loading="lazy">`;
    if (auto) cls += " cover-auto";
  } else if (imgs.length) {
    inner = collageHtml(imgs);
    cls += " cover-collage";
  } else {
    inner = esc(t.icon || "");
  }
  return `<div class="${cls}" style="${coverBg(t)}${css ? `;--ratio:${css}` : ""}">${inner}</div>`;
}
function tagsOf(t) {
  return Array.isArray(t && t.tags) ? t.tags.filter(Boolean) : [];
}
// 统计标签出现次数，按热度降序、名称升序
function tagCounts(list) {
  const m = new Map();
  (list || []).forEach((t) => tagsOf(t).forEach((x) => m.set(x, (m.get(x) || 0) + 1)));
  return [...m.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], "zh-CN"));
}
function parseTagParam(raw) {
  const seen = new Set();
  const out = [];
  String(raw || "")
    .split(",")
    .forEach((s) => {
      const tag = s.trim().replace(/^#+/, "");
      const key = tag.toLowerCase();
      if (tag && !seen.has(key)) {
        seen.add(key);
        out.push(tag);
      }
    });
  return out;
}
function card(t) {
  const isUn = unlocked(t);
  const tags = tagsOf(t);
  return `<a class="card" href="#/template/${t.id}">
    <div class="card-media">${coverHtml(t)}<span class="card-badge">${
      isUn ? '<span class="badge-unlocked">已解锁</span>' : `<span class="badge-price">${t.points} 积分</span>`
    }</span></div>
    <div class="card-body">
      <div class="card-cat"><span>${esc(t.catName)}</span>${t.itemCount ? `<span class="card-cat-count">含 ${t.itemCount} 个提示词</span>` : ""}</div>
      <h3>${esc(t.title)}</h3>
      ${
        tags.length
          ? `<div class="card-tags">${tags
              .slice(0, 2)
              .map((x) => `<span>#${esc(x)}</span>`)
              .join("")}${tags.length > 2 ? `<span class="more">+${tags.length - 2}</span>` : ""}</div>`
          : ""
      }
      <div class="card-foot"><span>${esc(ratioLabel(t.ratio))}</span><span>全模型通用</span></div>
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
  const tag = ($("#cat-tag") && $("#cat-tag").value) || "";
  location.hash = catHref(id, { q, tag });
  return false;
}
function home() {
  setTitle("");
  state.routeSeq++;
  const ts = [...state.catalog.templates].sort((a, b) => b.unlocks - a.unlocks);
  const totalTpl = state.catalog.templates.length;
  const totalCat = state.catalog.categories.length;
  const hotTags = tagCounts(state.catalog.templates).slice(0, 8);
  $("#app").innerHTML = `
  <section class="hero">
    <span class="eyebrow"><span class="dot"></span>设计师 AI 工作台 · ${totalCat} 个创作场景</span>
    <h1>把灵感变成<span class="grad">可复用的设计提示词</span></h1>
    <p class="hero-sub">电商主图、商品详情页、海报、包装与品牌、社交媒体图……精选 AI 提示词模板，解锁即用，一键复制中英文提示词。</p>
    <form class="hero-search" onsubmit="return heroSearch(event)">
      <span class="search-ico">${ico("search")}</span>
      <input id="q" type="search" placeholder="搜索模板或标签" autocomplete="off">
      <button class="btn btn-primary" type="submit">搜索模板</button>
    </form>
    ${
      hotTags.length
        ? `<div class="hero-tags"><span>热门标签</span>${hotTags
            .map(([tag, n]) => `<a href="${catHref("all", { tag })}">#${esc(tag)}<em>${n}</em></a>`)
            .join("")}</div>`
        : ""
    }
    <div class="hero-points">
      <span>${ico("check")} ${totalTpl} 个模板持续更新</span>
      <span>${ico("check")} 按组定价，积分解锁整组提示词</span>
      <span>${ico("check")} 299 元永久订阅全站</span>
    </div>
  </section>
  ${aiMarqueeHtml()}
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
              : `<li>${ico("check")} 到账 ${p.points} 积分</li><li>${ico("check")} 按模板标价积分解锁</li><li>${ico("check")} 解锁整组提示词永久可见</li>`
          }
        </ul>
        <button class="btn ${hot ? "btn-light" : "btn-ghost"} btn-block" onclick="buy('${esc(p.id)}')">支付宝购买</button>
      </div>`;
    })
    .join("")}</div>`;
}
function faqHtml() {
  return `<h2>常见问题</h2>
    <div class="faq-item"><h3>积分怎么获得？</h3><p>购买积分包后自动到账：10 元 = 100 积分、30 元 = 350 积分、50 元 = 600 积分。每个模板按所含图片与提示词数量单独定价（标价见模板详情页），解锁时按该标价扣除积分。</p></div>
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
    <p>不同模板按所含图片与提示词数量分别定价，积分解锁；永久订阅一次解锁全站。</p>
    ${
      u
        ? `<div class="balance-banner">${ico("coin")} <span>当前${u.forever ? "已开通永久会员" : `积分余额 <strong>${u.points}</strong> 积分`}</span></div>`
        : ""
    }
  </div>
  ${pricingHtml()}
  <section class="faq">${faqHtml()}</section>`;
}
function category(id, q, sort, tagParam) {
  state.routeSeq++;
  const found = state.catalog.categories.find((c) => c.id === id);
  const title = id === "all" ? "全部模板" : (found && found.name) || "模板";
  const sortKey = sort === "new" ? "new" : sort === "price" ? "price" : "hot";
  const kw = (q || "").trim().toLowerCase();
  const activeTags = parseTagParam(tagParam);
  const activeKeys = activeTags.map((x) => x.toLowerCase());
  const tagQ = activeTags.join(",");
  const sortParam = sortKey === "hot" ? "" : sortKey;
  const inCat = state.catalog.templates.filter((t) => id === "all" || t.cat === id);
  const matchKw = (t) =>
    !kw || `${t.title} ${t.catName} ${tagsOf(t).join(" ")}`.toLowerCase().includes(kw);
  const hasTag = (t, key) => tagsOf(t).some((x) => x.toLowerCase() === key);
  // 标签选项按「分类 + 关键词」统计，不受当前标签勾选影响，便于继续加选其他标签
  const facetMap = tagCounts(inCat.filter(matchKw)).filter(
    ([name], i) => i < 24 || activeKeys.includes(name.toLowerCase()),
  );
  activeTags.forEach((tag) => {
    const k = tag.toLowerCase();
    if (!facetMap.some(([name]) => name.toLowerCase() === k)) facetMap.push([tag, 0]);
  });
  let ts = inCat.filter((t) => matchKw(t) && activeKeys.every((k) => hasTag(t, k)));
  if (sortKey === "new") ts.sort((a, b) => b.id - a.id);
  else if (sortKey === "price") ts.sort((a, b) => a.points - b.points);
  else ts.sort((a, b) => b.unlocks - a.unlocks);
  setTitle(title);
  const sortLink = (key, label) =>
    `<a class="${sortKey === key ? "on" : ""}" href="${esc(catHref(id, { sort: key === "hot" ? "" : key, q, tag: tagQ }))}">${label}</a>`;
  const tagHrefFor = (tag) => {
    const next = activeKeys.includes(tag.toLowerCase())
      ? activeTags.filter((x) => x.toLowerCase() !== tag.toLowerCase())
      : [...activeTags, tag];
    return catHref(id, { q, sort: sortParam, tag: next.join(",") });
  };
  const tagSummary = activeTags.length ? `，已选标签 ${activeTags.map((x) => `#${esc(x)}`).join(" ")}` : "";
  $("#app").innerHTML = `
  <div class="page-head">
    <div>
      <span class="eyebrow small"><span class="dot"></span>模板库</span>
      <h1>${esc(title)}</h1>
      <p>共 ${ts.length} 个模板${kw ? `，搜索「${esc(q)}」` : ""}${tagSummary}</p>
    </div>
    <form class="inline-search" onsubmit="return categorySearch(event,'${esc(id)}')">
      ${ico("search")}
      <input id="cat-q" value="${esc(q || "")}" placeholder="搜索模板或标签" autocomplete="off">
      <input type="hidden" id="cat-tag" value="${esc(tagQ)}">
      <button class="btn btn-dark btn-sm" type="submit">搜索</button>
    </form>
  </div>
  ${cats(id)}
  ${
    facetMap.length
      ? `<div class="tag-filter">
    <span class="tag-filter-label">标签</span>
    <div class="tag-chips">${facetMap
      .map(([tag, n]) => {
        const on = activeKeys.includes(tag.toLowerCase());
        return `<a class="tag-chip${on ? " on" : ""}" href="${esc(tagHrefFor(tag))}" aria-pressed="${on}">#${esc(tag)}${
          n ? `<em>${n}</em>` : ""
        }</a>`;
      })
      .join("")}</div>
    ${activeTags.length ? `<a class="clear-q" href="${esc(catHref(id, { q, sort: sortParam }))}">清除标签</a>` : ""}
  </div>`
      : ""
  }
  <div class="toolbar">
    <span class="muted small">排序</span>
    <div class="seg">${sortLink("hot", "热门")}${sortLink("new", "最新")}${sortLink("price", "价格")}</div>
    ${kw ? `<a class="clear-q" href="${esc(catHref(id, { tag: tagQ }))}">清除搜索</a>` : ""}
  </div>
  <div class="grid">${
    ts.map(card).join("") ||
    emptyState(
      "search",
      "没有找到相关模板",
      activeTags.length ? "当前标签组合下暂无模板，可减少标签或换个关键词" : "换个关键词试试，或查看全部模板",
      `<a class="btn btn-primary btn-sm" href="${
        activeTags.length ? esc(catHref(id, { q })) : "#/category/all"
      }">${activeTags.length ? "清除标签筛选" : "查看全部模板"}</a>`,
    )
  }</div>`;
}

/* ---------------- 模板详情 ---------------- */

// 适配的主流生图 AI 工具（只做设计提示词，不列视频模型）；有自托管 logo 的显示图标，其余显示名称
const AI_TOOLS = [
  { name: "GPT", logo: "assets/ai/gpt.svg", alias: ["gpt", "chatgpt", "openai", "dall"] },
  { name: "即梦 AI", logo: "assets/ai/jimeng.png", alias: ["即梦", "seedream", "dreamina"] },
  { name: "Gemini", logo: "assets/ai/gemini.svg", alias: ["gemini", "nano banana", "banana"] },
  { name: "Midjourney", logo: "assets/ai/midjourney.svg", alias: ["midjourney", "mj"] },
  { name: "Stable Diffusion", logo: "assets/ai/stable-diffusion.svg", alias: ["stable diffusion", "stability", "sd"] },
  { name: "通义万相", logo: "assets/ai/tongyi.png", alias: ["通义", "万相", "wanx", "qwen-image"] },
  { name: "豆包", logo: "assets/ai/doubao.svg", alias: ["豆包", "doubao"] },
  { name: "可图 Kolors", logo: "assets/ai/kolors.svg", alias: ["可图", "kolors"] },
  { name: "腾讯混元", logo: "assets/ai/hunyuan.svg", alias: ["混元", "hunyuan"] },
  { name: "FLUX", logo: "assets/ai/flux.svg", alias: ["flux"] },
  { name: "Ideogram", logo: "assets/ai/ideogram.svg", alias: ["ideogram"] },
  { name: "Recraft", logo: "assets/ai/recraft.svg", alias: ["recraft"] },
  { name: "Grok", logo: "assets/ai/grok.svg", alias: ["grok", "xai"] },
  { name: "Adobe Firefly", logo: "assets/ai/firefly.svg", alias: ["firefly", "adobe"] },
];
function aiMarqueeHtml() {
  const chip = (x) =>
    `<span class="ai-pill"><img class="ai-logo" src="${esc(x.logo)}" alt="" width="18" height="18" loading="lazy">${esc(x.name)}</span>`;
  const group = (hidden) =>
    `<div class="ai-marquee-group"${hidden ? ' aria-hidden="true"' : ""}>${AI_TOOLS.map(chip).join("")}</div>`;
  return `<section class="ai-marquee" aria-label="适配所有生图 AI 工具，不限模型">
    <div class="ai-marquee-label"><span class="ai-marquee-text">适配生图 AI</span><strong>全模型通用</strong></div>
    <div class="ai-marquee-viewport">
      <div class="ai-marquee-track">${group(false)}${group(true)}</div>
    </div>
  </section>`;
}

function detailItems(t) {
  const list = Array.isArray(t && t.items) ? t.items : [];
  if (list.length) return list;
  if (!t) return [];
  return [
    {
      id: 0,
      title: "",
      image: t.cover || "",
      promptZh: t.promptZh || "",
      promptEn: t.promptEn || "",
      params: t.params || "",
      tips: t.tips || "",
    },
  ];
}

// 详情页封面：把模板前几条图排成一张封面（参考小红书长图封面的拼版方式），和商品卡片缩略图保持同一套拼图规则：
// 1 张铺满；2 张左右并排；3 张左侧上下 + 右侧通高；4 张 2×2。
// 详情页图片本身是竖长图（如 9:16），拼图改用接近卡片封面的 4:3 横版，避免整张竖长封面把右侧提示词挤到很下面。
function galleryCoverImages(t, items, limit = 4) {
  const list = (items || [])
    .map((it, i) => ({ it, i, image: String((it && it.image) || "").trim() }))
    .filter((x) => x.image);
  // items 里没有图片（列表接口只返 previewImages）时，退到 previewImages；点击效果同查看大图
  if (list.length) return list.slice(0, limit);
  const previews = Array.isArray(t && t.previewImages) ? t.previewImages : [];
  return previews
    .map((image, i) => ({ it: { image, title: "" }, i, image: String(image || "").trim() }))
    .filter((x) => x.image)
    .slice(0, limit);
}
function galleryCoverHtml(t, items) {
  const imgs = galleryCoverImages(t, items, 4);
  if (!imgs.length) return "";
  const n = Math.min(imgs.length, 4);
  const css = ratioToCss(t.ratio);
  const fallback = imgs.every((x) => !(x.it && x.it.image && items.some((y) => y === x.it)));
  const openExpr = (i) => (fallback ? `openPreviewView(${i}, this)` : `openCoverView(${i})`);
  const [rw, rh] = css ? css.split("/").map(Number) : [16, 9];
  // 竖图模板（高比宽大）用 4:3 拼版，横图模板保留原比例；单张图按模板原比例展示
  const aspect = n === 1 ? (css || "1/1") : rh > rw ? "4/3" : css || "4/3";
  return `<div class="gcover gcover-${n}" style="--gcover-aspect:${aspect}">${imgs
    .map(
      (x, idx) =>
        `<button type="button" class="gcover-cell gcover-cell-${idx}" data-i="${x.i}" aria-label="查看第 ${x.i + 1} 张图，共 ${items.length} 张" onclick="${openExpr(x.i)}">
          <img src="${esc(mediaUrl(x.image))}" alt="${esc((x.it.title || t.title || "") + " · 第 " + (x.i + 1) + " 张")}" draggable="false" loading="${idx ? "lazy" : "eager"}">
        </button>`,
    )
    .join("")}</div>`;
}

function galleryHtml(t, items) {
  const css = ratioToCss(t.ratio);
  const multi = items.length > 1;
  const cover = galleryCoverImages(t, items, 4);
  const previewOnly = cover.length > 0 && !cover.some((x) => items.includes(x.it)) || !cover.length && !items.some((it) => it && it.image);
  const totalCount = Math.max(items.length, (t.previewImages || []).length);
  const open0 = previewOnly ? "openPreviewView(0, this)" : "openCoverView(0)";
  return `<div class="gallery${css ? "" : " gallery-auto"}${cover.length >= 2 ? " has-cover" : ""}" id="gallery"${css ? ` style="--ratio:${css}"` : ""}>
    ${
      cover.length >= 2
        ? `<div class="gallery-cover" id="gallery-cover" role="group" aria-label="模板封面图，点击可查看大图">
            ${galleryCoverHtml(t, items)}
            <span class="gcover-count">共 ${totalCount} 张</span>
            <button type="button" class="gcover-expand" onclick="${open0}" aria-label="展开全部图片">${ico("expand")}<span>展开</span></button>
          </div>`
        : ""
    }
    <div class="gallery-viewer" id="gallery-viewer" hidden>
      <div class="gallery-viewport" id="gallery-viewport" tabindex="0" role="group" aria-label="模板图片预览，可左右滑动或使用方向键切换"
        onkeydown="if(event.key==='ArrowLeft'){stepGallery(-1);event.preventDefault()}else if(event.key==='ArrowRight'){stepGallery(1);event.preventDefault()}else if(event.key==='Escape'){closeCoverView();event.preventDefault()}">
        <div class="gallery-track" id="gallery-track">
          ${items
            .map(
              (it, i) =>
                `<div class="gallery-slide" data-i="${i}">${
                  it.image
                    ? `<img src="${esc(mediaUrl(it.image))}" alt="${esc((it.title || t.title || "") + " · 第 " + (i + 1) + " 张")}" draggable="false">`
                    : `<div class="gallery-ph">${esc(t.icon || "✦")}</div>`
                }</div>`,
            )
            .join("")}
        </div>
        ${
          multi
            ? `<button type="button" class="gallery-nav prev" aria-label="上一张" onclick="stepGallery(-1)">${ico("chev")}</button>
        <button type="button" class="gallery-nav next" aria-label="下一张" onclick="stepGallery(1)">${ico("chev")}</button>
        <span class="gallery-count" id="gallery-count">1 / ${items.length}</span>`
            : ""
        }
      </div>
      ${
        multi
          ? `<div class="gallery-thumbs" id="gallery-thumbs" role="tablist" aria-label="选择图片">${items
              .map(
                (it, i) =>
                  `<button type="button" class="gallery-thumb${i === 0 ? " on" : ""}" data-i="${i}" role="tab" aria-label="第 ${
                    i + 1
                  } 张" onclick="setGallery(${i})">${
                    it.image ? `<img src="${esc(mediaUrl(it.image))}" alt="" loading="lazy" draggable="false">` : `<span>${i + 1}</span>`
                  }</button>`,
              )
              .join("")}</div>`
          : ""
      }
    </div>
  </div>`;
}

// 列表接口只带 previewImages 时，用模板详情接口补齐 items 后再打开图集
async function openPreviewView(idx = 0, el) {
  const t = state.detail;
  if (!t) return;
  if (el) el.disabled = true;
  try {
    const full = await api(`/api/templates/${t.id}`);
    if (full && !Array.isArray(full.items) && Array.isArray(t.previewImages) && t.previewImages.length) {
      full.items = t.previewImages.map((image, i) => ({ id: i, title: "", image, promptZh: "", promptEn: "", params: "", tips: "" }));
    }
    if (full && Array.isArray(full.items) && full.items.length) {
      state.detail = full;
      state.detailIndex = Math.max(0, Math.min(full.items.length - 1, Number(idx) || 0));
      const media = $(".detail-media");
      if (media) {
        const meta = media.querySelector(".detail-media-meta")?.outerHTML || "";
        media.innerHTML = `${galleryHtml(full, full.items)}${meta}`;
        bindGallerySwipe();
        openCoverView(state.detailIndex);
        renderPromptStage(state.detailIndex, false);
      }
      return;
    }
  } catch {
    /* 拉取失败则退回用 previewImages 直接展示 */
  }
  const previews = Array.isArray(t.previewImages) ? t.previewImages : [];
  if (previews.length) {
    const pseudo = previews.map((image, i) => ({ id: i, title: "", image, promptZh: "", promptEn: "", params: "", tips: "" }));
    state.detail = { ...t, items: pseudo };
    state.detailIndex = Math.max(0, Math.min(previews.length - 1, Number(idx) || 0));
    const media = $(".detail-media");
    if (media) {
      const meta = media.querySelector(".detail-media-meta")?.outerHTML || "";
      media.innerHTML = `${galleryHtml(state.detail, pseudo)}${meta}`;
      bindGallerySwipe();
      openCoverView(state.detailIndex);
      renderPromptStage(state.detailIndex, false);
    }
  }
}

// 封面拼图点击后展开单项大图（保留原来的左右滑动、方向键和缩略图）
function openCoverView(idx = 0) {
  const t = state.detail;
  if (!t) return;
  const n = detailItems(t).length;
  if (!n) return;
  const i = Math.max(0, Math.min(n - 1, Number(idx) || 0));
  state.detailIndex = i;
  const viewer = $("#gallery-viewer");
  const cov = $("#gallery-cover");
  if (!viewer) return;
  viewer.hidden = false;
  if (cov) cov.classList.add("is-hidden");
  syncGallery();
  renderPromptStage(i, false);
  const vp = $("#gallery-viewport");
  if (vp) vp.focus({ preventScroll: true });
}
function closeCoverView() {
  const viewer = $("#gallery-viewer");
  const cov = $("#gallery-cover");
  if (!viewer) return;
  viewer.hidden = true;
  if (cov) cov.classList.remove("is-hidden");
}
// 详情页「长图预览」：把这一组竖版图按顺序拼成一条可上下滚动的长图（模拟最终详情页的阅读效果）。
// 仅当模板是长图类（详情页/海报分类，或比例为 9:16 之类竖版且条目 ≥ 2 张）时展示，避免把主图拼成长图。
function isLongDetail(t, items) {
  const imgs = (items || []).filter((it) => it && it.image);
  if (imgs.length < 2) return false;
  const css = ratioToCss(t.ratio);
  const ratio = css ? css.split("/").map(Number) : [];
  const tall = ratio.length === 2 ? ratio[1] > ratio[0] : t.cat === "detail";
  if (!tall) return false;
  if (t.cat === "detail" || t.cat === "poster") return true;
  return !!ratio.length && ratio[1] / ratio[0] >= 1.5;
}
function longPreviewHtml(t, items) {
  if (!isLongDetail(t, items)) return "";
  const css = ratioToCss(t.ratio) || "9/16";
  const imgs = (items || []).filter((it) => it && it.image);
  return `<div class="long-preview" id="long-preview" style="--long-ratio:${css}">
    <div class="long-head">
      <h3>${ico("scroll")} 长图预览<span class="long-count">共 ${imgs.length} 屏</span></h3>
      <button type="button" class="btn btn-ghost btn-sm" onclick="openLongView()">${ico("expand")} 放大查看</button>
    </div>
    <div class="long-scroll" id="long-scroll" tabindex="0" aria-label="模板长图预览，可上下滚动查看">
      <div class="long-strip">
        ${imgs
          .map(
            (it, i) =>
              `<figure class="long-item" data-i="${i}"><img src="${esc(mediaUrl(it.image))}" alt="${esc((it.title || t.title || "") + " · 第 " + (i + 1) + " 屏")}" loading="${i < 2 ? "eager" : "lazy"}" draggable="false"></figure>`,
          )
          .join("")}
      </div>
    </div>
    <p class="long-tip">上下滑动查看按顺序拼接好的整组详情页，点「放大查看」可全屏逐屏浏览。</p>
  </div>`;
}
function openLongView() {
  const el = $("#long-preview");
  if (!el) return;
  el.classList.toggle("is-expanded");
  const btn = el.querySelector(".long-head .btn");
  if (btn) btn.innerHTML = el.classList.contains("is-expanded") ? `${ico("close")} 收起` : `${ico("expand")} 放大查看`;
  if (el.classList.contains("is-expanded")) {
    el.scrollIntoView({ behavior: "smooth", block: "start" });
  }
}

function promptStageHtml(t, idx) {
  const items = detailItems(t);
  const total = items.length;
  const cur = items[idx] || items[0] || {};
  const u = state.user;
  const pad = (n) => String(n).padStart(2, "0");
  const head = `<div class="stage-head">
      <span class="stage-index">提示词 ${pad(idx + 1)}<em>/ ${pad(total)}</em></span>
      ${cur.title ? `<strong class="stage-title">${esc(cur.title)}</strong>` : ""}
    </div>`;
  if (t.locked) {
    return `${head}
    <div class="lock-panel">
      <div class="lock-icon">${ico("lock")}</div>
      <div class="lock-body"><h3>解锁整组提示词</h3><p>解锁后可查看每张图对应的中英文提示词、参数建议与使用技巧，永久有效。</p></div>
      <div class="lock-price"><strong>${t.points}</strong><span>积分</span></div>
    </div>
    <div class="lock-actions">
      <button class="btn btn-primary btn-lg" onclick="unlock(${t.id})">${u ? `${ico("unlock")} 用积分解锁` : `${ico("user")} 登录后解锁`}</button>
      <a class="btn btn-ghost btn-lg" href="#/pricing">299 元永久订阅</a>
    </div>
    <p class="muted small">${
      u ? `当前积分 ${u.points}${u.forever ? " · 永久会员" : ""}，解锁后永久可见` : "登录后即可用积分或开通永久订阅解锁"
    }</p>`;
  }
  return `${head}
    <section class="prompt-block">
      <div class="prompt-head"><h3>中文提示词</h3><button class="btn btn-dark btn-sm" onclick="copyText('zh', this)">${ico("copy")} 一键复制</button></div>
      <div class="prompt">${esc(cur.promptZh || "")}</div>
    </section>
    <section class="prompt-block">
      <div class="prompt-head"><h3>英文提示词</h3><button class="btn btn-ghost btn-sm" onclick="copyText('en', this)">${ico("copy")} 复制英文</button></div>
      <div class="prompt">${cur.promptEn ? esc(cur.promptEn) : '<span class="muted">暂无英文提示词</span>'}</div>
    </section>
    <div class="info-grid">
      <div class="info-card"><h4>参数建议</h4><p>${cur.params ? esc(cur.params) : "—"}</p></div>
      <div class="info-card"><h4>使用技巧</h4><p>${cur.tips ? esc(cur.tips) : "—"}</p></div>
    </div>
    <p class="prompt-tip">${ico("info")}<span><strong>使用提示</strong>：复制后请把提示词里的品牌名、产品信息与画面元素替换成你自己的内容再生成，不要直接照搬。<a class="prompt-tip-link" href="#/replace?tpl=${t.id}&i=${idx}">用替换器一键替换 →</a></span></p>`;
}

function markPromptScroll(root) {
  (root || document).querySelectorAll(".prompt").forEach((el) => {
    const block = el.closest(".prompt-block");
    if (block) block.classList.toggle("is-scroll", el.scrollHeight > el.clientHeight + 1);
  });
}

function renderPromptStage(idx, animate = true) {
  const t = state.detail;
  const stage = $("#prompt-stage");
  if (!t || !stage) return;
  stage.innerHTML = promptStageHtml(t, idx);
  markPromptScroll(stage);
  if (animate) {
    stage.classList.remove("is-swapping");
    void stage.offsetWidth;
    stage.classList.add("is-swapping");
  }
}

function syncGallery() {
  const t = state.detail;
  if (!t) return;
  const items = detailItems(t);
  const n = items.length;
  if (!n) return;
  const i = Math.max(0, Math.min(n - 1, Number(state.detailIndex) || 0));
  const track = $("#gallery-track");
  if (track) track.style.transform = `translateX(-${i * 100}%)`;
  const cnt = $("#gallery-count");
  if (cnt) cnt.textContent = `${i + 1} / ${n}`;
  document.querySelectorAll("#gallery-thumbs .gallery-thumb").forEach((b) => {
    const on = Number(b.dataset.i) === i;
    b.classList.toggle("on", on);
    b.setAttribute("aria-selected", on ? "true" : "false");
  });
  document.querySelectorAll("#gallery-cover .gcover-cell").forEach((b) => {
    const on = Number(b.dataset.i) === i;
    b.classList.toggle("on", on);
  });
}

function setGallery(i) {
  const t = state.detail;
  if (!t) return;
  const n = detailItems(t).length;
  if (!n) return;
  const next = ((i % n) + n) % n;
  if (next === (state.detailIndex || 0)) return;
  state.detailIndex = next;
  syncGallery();
  renderPromptStage(next, true);
}

function stepGallery(d) {
  setGallery((Number(state.detailIndex) || 0) + d);
}

function bindGallerySwipe() {
  const vp = $("#gallery-viewport");
  if (!vp || vp.dataset.bound === "1") return;
  vp.dataset.bound = "1";
  let sx = 0;
  let sy = 0;
  let tracking = false;
  const start = (x, y) => {
    sx = x;
    sy = y;
    tracking = true;
  };
  const end = (x, y) => {
    if (!tracking) return;
    tracking = false;
    const dx = x - sx;
    const dy = y - sy;
    if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * 1.2) stepGallery(dx < 0 ? 1 : -1);
  };
  vp.addEventListener("touchstart", (e) => {
    const p = e.touches && e.touches[0];
    if (p) start(p.clientX, p.clientY);
  }, { passive: true });
  vp.addEventListener("touchend", (e) => {
    const p = e.changedTouches && e.changedTouches[0];
    if (p) end(p.clientX, p.clientY);
  }, { passive: true });
  vp.addEventListener("touchcancel", () => { tracking = false; }, { passive: true });
  vp.addEventListener("pointerdown", (e) => {
    if (e.pointerType === "touch" || e.button !== 0) return;
    start(e.clientX, e.clientY);
  });
  vp.addEventListener("pointerup", (e) => {
    if (e.pointerType === "touch") return;
    end(e.clientX, e.clientY);
  });
  vp.addEventListener("dragstart", (e) => e.preventDefault());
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
  state.detailIndex = 0;
  setTitle(t.title);
  const items = detailItems(t);
  const un = !t.locked;
  const catLink = `#/category/${encodeURIComponent(t.cat)}`;
  const statsHtml = `<div class="detail-media-meta">
      <div><strong>${items.length} 条</strong><span>整组提示词</span></div>
      <div><strong>${esc(ratioLabel(t.ratio))}</strong><span>${t.ratio ? "展示比例" : "保留原比例"}</span></div>
      <div><strong>全模型</strong><span>适配 AI 工具</span></div>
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
      ${galleryHtml(t, items)}
      ${statsHtml}
    </div>
    <div class="detail-main">
      <div class="detail-head">
        <div class="detail-tags">
          <a class="tag" href="${catLink}">${esc(t.catName)}</a>
          ${un ? '<span class="tag tag-success">已解锁</span>' : '<span class="tag tag-warm">未解锁</span>'}
        </div>
        <div class="detail-actions">
          <button type="button" class="btn btn-ghost share-btn" onclick="share(${t.id})" aria-label="分享模板">${ico("share")}<span>分享</span></button>
          <button type="button" id="fav-btn" class="btn btn-ghost fav-btn ${t.favorited ? "active" : ""}" onclick="fav(${t.id})" aria-label="收藏模板">${ico(
            "heart",
            t.favorited ? "ico-fill" : "",
          )}<span>${t.favorited ? "已收藏" : "收藏"}</span></button>
        </div>
      </div>
      <h1>${esc(t.title)}</h1>
      ${
        tagsOf(t).length
          ? `<div class="detail-tag-links">${tagsOf(t)
              .map((x) => `<a class="tag tag-link" href="${esc(catHref("all", { tag: x }))}">#${esc(x)}</a>`)
              .join("")}</div>`
          : ""
      }
      <p class="detail-sub">${
        un
          ? `共 ${items.length} 个提示词：点击左侧封面图可展开查看每张图，提示词会同步切换。`
          : `共 ${items.length} 张图，点击封面图即可逐张预览；提示词需解锁查看。`
      }</p>
      ${longPreviewHtml(t, items)}
      <div class="prompt-stage" id="prompt-stage">${promptStageHtml(t, 0)}</div>
    </div>
  </div>`;
  bindGallerySwipe();
  markPromptScroll($("#prompt-stage"));
}
function copyText(lang, btn) {
  const t = state.detail;
  if (!t) return;
  const cur = detailItems(t)[Number(state.detailIndex) || 0] || {};
  const text = lang === "zh" ? cur.promptZh : cur.promptEn;
  if (!text) return toast("暂无可复制内容", "warn");
  const done = () => {
    toast("已复制到剪贴板", "ok");
    if (btn) {
      const old = btn.innerHTML;
      btn.innerHTML = `${ico("check")} 已复制`;
      setTimeout(() => {
        btn.innerHTML = old;
      }, 1600);
    }
  };
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(text).then(done, () => toast("复制失败，请手动选择复制", "err"));
  } else {
    toast("复制失败，请手动选择复制", "err");
  }
}
async function share(id) {
  const t = state.detail && state.detail.id === id ? state.detail : state.catalog.templates.find((x) => x.id === id);
  // 分享落地页地址（templates/<id>/ 由 scripts/build-seo.mjs 预渲染，带分享卡片与搜索摘要）
  const url = `${location.origin}/templates/${id}/`;
  const title = t ? `${t.title} · LunaSol` : "LunaSol · 设计师AI工作台";
  const text = t ? `${t.catName || "设计"} AI 提示词模板：${t.title}，${t.points} 积分解锁` : "";
  if (navigator.share) {
    try {
      await navigator.share({ title, text, url });
      return;
    } catch (e) {
      if (e && e.name === "AbortError") return;
    }
  }
  try {
    await navigator.clipboard.writeText(url);
    toast("链接已复制，发给朋友看看吧", "ok");
  } catch {
    window.prompt("复制链接分享给朋友", url);
  }
}
async function fav(id) {
  if (!state.user) return goLogin("#/template/" + id);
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
    toast(r.favorited ? "已收藏" : "已取消收藏", "ok");
    if (!location.hash.startsWith("#/template/")) route();
  } catch (e) {
    if (e.status === 401) return goLogin("#/template/" + id);
    toast(e.message, "err");
  }
}
async function unlock(id) {
  if (!state.user) return goLogin("#/template/" + id);
  try {
    const r = await api("/api/templates/" + id + "/unlock", { method: "POST" });
    state.user = r.user;
    const item = state.catalog.templates.find((x) => x.id === id);
    if (item && !r.already) item.unlocks++;
    authbar();
    toast(r.already ? "已解锁" : "解锁成功", "ok");
    detail(id);
  } catch (e) {
    if (e.status === 401) return goLogin("#/template/" + id);
    if (e.status === 402) {
      toast("积分不足，先充值", "warn");
      return (location.hash = "#/pricing");
    }
    toast(e.message, "err");
  }
}
async function buy(pid) {
  if (!state.user) return goLogin("#/pricing");
  const channel = /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent) ? "wap" : "page";
  try {
    const r = await api("/api/orders", { method: "POST", body: { planId: pid, channel } });
    toast("正在跳转支付宝…", "info");
    location.href = r.payUrl;
  } catch (e) {
    if (e.status === 401) return goLogin("#/pricing");
    toast(e.message, "err");
  }
}

/* ---------------- 登录 ---------------- */

function loadLoginMode() {
  // 默认优先展示「密码登录」；历史选择不再影响默认 tab，仍可用 ?mode=code 或手动切换
  return "password";
}
function saveLoginMode(mode) {
  state.loginMode = mode === "password" ? "password" : "code";
}
function completeAuth(r, mode, next) {
  state.token = r.token;
  localStorage.setItem("ls_token", r.token);
  state.user = r.user;
  state.lastEmail = "";
  saveLoginMode(mode);
  authbar();
  const target = safeNext(next) || "#/me";
  if (location.hash === target) route();
  else location.hash = target;
}
function togglePw(inputId, btn) {
  const el = $("#" + inputId);
  if (!el) return;
  const show = el.type === "password";
  el.type = show ? "text" : "password";
  if (btn) {
    btn.innerHTML = ico(show ? "eyeOff" : "eye");
    btn.setAttribute("aria-label", show ? "隐藏密码" : "显示密码");
  }
}
function switchLoginMode(mode) {
  saveLoginMode(mode);
  login(state.loginNext, state.loginMode);
}
function login(next, mode) {
  if (mode === "code" || mode === "password") saveLoginMode(mode);
  else state.loginMode = loadLoginMode();
  const m = state.loginMode;
  setTitle(m === "password" ? "密码登录" : "登录");
  clearInterval(state.codeTimer);
  state.codeTimer = null;
  state.routeSeq++;
  state.loginNext = safeNext(next);
  const resetHref = `#/reset-password${state.loginNext ? `?next=${encodeURIComponent(state.loginNext)}` : ""}`;
  const registerHref = `#/register${state.loginNext ? `?next=${encodeURIComponent(state.loginNext)}` : ""}`;
  const emailVal = esc(state.lastEmail || "");
  $("#app").innerHTML = `
  <div class="auth-wrap">
    <div class="auth-card">
      <div class="auth-side">
        <div class="auth-brand"><img class="logo-mark" src="logo.png?v=2" alt="" width="42" height="40"><span>Luna<b>Sol</b></span></div>
        <h2>设计师的 AI<br>提示词工作台</h2>
        <p>解锁即用的中英文提示词模板，覆盖电商主图、商品详情页、海报、包装、Logo 与品牌、社交媒体图等设计场景。</p>
        <ul class="auth-points">
          <li>${ico("check")} 注册时设置登录密码，之后无需每次收验证码</li>
          <li>${ico("check")} 也可使用邮箱验证码快捷登录</li>
          <li>${ico("check")} 积分、解锁与收藏云端同步</li>
        </ul>
      </div>
      <div class="auth-form-panel">
        <div class="auth-tabs" role="tablist" aria-label="登录方式">
          <button type="button" role="tab" aria-selected="${m === "password"}" class="${m === "password" ? "on" : ""}" onclick="switchLoginMode('password')">密码登录</button>
          <button type="button" role="tab" aria-selected="${m === "code"}" class="${m === "code" ? "on" : ""}" onclick="switchLoginMode('code')">验证码登录</button>
        </div>
        ${
          m === "password"
            ? `<h1>密码登录</h1>
        <p class="auth-sub">使用邮箱与密码登录 LunaSol${state.loginNext ? "，登录后自动返回上一页" : ""}</p>
        <form onsubmit="return doPasswordLogin(event)" novalidate>
          <label class="field"><span>邮箱</span>
            <div class="input-wrap">${ico("mail")}<input id="email" type="email" inputmode="email" autocomplete="username" required placeholder="name@example.com" value="${emailVal}"></div>
          </label>
          <label class="field"><span>密码</span>
            <div class="input-wrap">${ico("lock")}<input id="login-password" type="password" autocomplete="current-password" maxlength="64" required placeholder="请输入登录密码">
              <button type="button" class="pw-toggle" aria-label="显示密码" onclick="togglePw('login-password', this)">${ico("eye")}</button>
            </div>
          </label>
          <div class="auth-row">
            <a href="${esc(resetHref)}">忘记密码？</a>
            <span>还没有密码？<a href="${esc(resetHref)}">验证邮箱后设置</a></span>
          </div>
          <button id="pw-login-btn" class="btn btn-primary btn-lg btn-block" type="submit">登录</button>
        </form>
        <p class="auth-note">${ico("shield")} 密码加密保存，登录时无需等待邮箱验证码</p>`
            : `<h1>验证码登录</h1>
        <p class="auth-sub">使用邮箱验证码登录已注册账号${state.loginNext ? "，登录后自动返回上一页" : ""}</p>
        <form onsubmit="return doLogin(event)" novalidate>
          <label class="field"><span>邮箱</span>
            <div class="input-wrap">${ico("mail")}<input id="email" type="email" inputmode="email" autocomplete="email" required placeholder="name@example.com" value="${emailVal}"></div>
          </label>
          <label class="field"><span>验证码</span>
            <div class="code-row">
              <div class="input-wrap">${ico("shield")}<input id="code" inputmode="numeric" autocomplete="one-time-code" maxlength="6" required placeholder="6 位验证码"></div>
              <button type="button" id="sendcode" class="btn btn-ghost send-code" onclick="sendCode()">获取验证码</button>
            </div>
          </label>
          <button id="login-btn" class="btn btn-primary btn-lg btn-block" type="submit">登录</button>
        </form>
        <p class="auth-note">${ico("lock")} 验证码 10 分钟内有效，仅可使用一次；新用户请先注册</p>`
        }
        <div class="auth-divider"><span>还没有账号？</span></div>
        <a id="to-register" class="btn btn-ghost btn-lg btn-block auth-register" href="${esc(registerHref)}">立即注册</a>
        <p class="auth-consent">登录即表示你已阅读并同意 <a href="#/terms">《用户协议》</a> 与 <a href="#/privacy">《隐私政策》</a></p>
      </div>
    </div>
  </div>`;
}
async function sendCode(emailSel = "#email", btnSel = "#sendcode", endpoint = "/api/auth/email-code") {
  const email = ($(emailSel) && $(emailSel).value.trim()) || "";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return toast("请输入正确的邮箱", "err");
  const btn = $(btnSel);
  if (!btn || btn.disabled) return;
  btn.disabled = true;
  btn.textContent = "发送中…";
  try {
    const r = await api(endpoint, { method: "POST", body: { email } });
    state.lastEmail = email;
    toast("验证码已发送，请查收邮箱", "ok");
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
    toast(e.message, "err");
  }
}
async function doLogin(e) {
  e.preventDefault();
  const email = ($("#email") && $("#email").value.trim()) || "";
  const code = ($("#code") && $("#code").value.trim()) || "";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    toast("请输入正确的邮箱", "err");
    return false;
  }
  if (!/^\d{6}$/.test(code)) {
    toast("请输入 6 位验证码", "err");
    return false;
  }
  const btn = $("#login-btn");
  if (btn) {
    btn.disabled = true;
    btn.textContent = "登录中…";
  }
  try {
    const r = await api("/api/auth/verify", { method: "POST", body: { email, code } });
    const next = state.loginNext || "#/me";
    state.loginNext = "";
    completeAuth(r, "code", next);
    toast(r.user && !r.user.hasPassword ? "登录成功，可在个人中心设置登录密码" : "登录成功", "ok");
  } catch (err) {
    if (btn) {
      btn.disabled = false;
      btn.textContent = "登录";
    }
    toast(err.message, "err");
  }
  return false;
}
async function doPasswordLogin(e) {
  e.preventDefault();
  const email = ($("#email") && $("#email").value.trim()) || "";
  const password = ($("#login-password") && $("#login-password").value) || "";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    toast("请输入正确的邮箱", "err");
    return false;
  }
  if (!password) {
    toast("请输入密码", "err");
    return false;
  }
  const btn = $("#pw-login-btn");
  if (btn) {
    btn.disabled = true;
    btn.textContent = "登录中…";
  }
  try {
    const r = await api("/api/auth/login", { method: "POST", body: { email, password } });
    const next = state.loginNext || "#/me";
    state.loginNext = "";
    completeAuth(r, "password", next);
    toast("登录成功", "ok");
  } catch (err) {
    state.lastEmail = email;
    if (btn) {
      btn.disabled = false;
      btn.textContent = "登录";
    }
    toast(err.message, "err");
  }
  return false;
}
function resetPasswordPage(next) {
  setTitle("设置 / 重置密码");
  clearInterval(state.codeTimer);
  state.codeTimer = null;
  state.routeSeq++;
  state.resetNext = safeNext(next);
  const loggedIn = !!state.user;
  const hasPw = !!(loggedIn && state.user.hasPassword);
  const email = loggedIn ? state.user.email : state.lastEmail || "";
  const backHref = loggedIn
    ? "#/me"
    : state.resetNext
      ? `#/login?next=${encodeURIComponent(state.resetNext)}`
      : "#/login";
  const registerHref = `#/register${state.resetNext ? `?next=${encodeURIComponent(state.resetNext)}` : ""}`;
  $("#app").innerHTML = `
  <div class="auth-wrap">
    <div class="auth-card">
      <div class="auth-side">
        <div class="auth-brand"><img class="logo-mark" src="logo.png?v=2" alt="" width="42" height="40"><span>Luna<b>Sol</b></span></div>
        <h2>${hasPw ? "重置登录密码" : "设置登录密码"}</h2>
        <p>${
          loggedIn
            ? "为保障账号安全，修改登录密码前需要验证当前账号邮箱。"
            : "通过邮箱验证码确认是本人操作后，即可设置新密码并自动登录。"
        }</p>
        <ul class="auth-points">
          <li>${ico("check")} 验证码发送至${loggedIn ? "当前" : "你的"}注册邮箱，10 分钟内有效</li>
          <li>${ico("check")} 密码 8-64 位，需同时包含字母和数字</li>
          <li>${ico("check")} 重置成功后，其他设备上的登录会自动失效</li>
        </ul>
      </div>
      <div class="auth-form-panel">
        <h1>${hasPw ? "重置密码" : "验证邮箱设置密码"}</h1>
        <p class="auth-sub">${hasPw ? "验证邮箱后设置新的登录密码" : "验证邮箱归属后设置登录密码，之后登录无需每次收验证码"}</p>
        <form onsubmit="return doResetPassword(event)" novalidate>
          <label class="field"><span>邮箱</span>
            <div class="input-wrap">${ico("mail")}<input id="reset-email" type="email" inputmode="email" autocomplete="email" required placeholder="name@example.com" value="${esc(email)}" ${
              loggedIn ? "readonly" : ""
            }></div>
          </label>
          <label class="field"><span>邮箱验证码</span>
            <div class="code-row">
              <div class="input-wrap">${ico("shield")}<input id="reset-code" inputmode="numeric" autocomplete="one-time-code" maxlength="6" required placeholder="6 位验证码"></div>
              <button type="button" id="reset-code-btn" class="btn btn-ghost send-code" onclick="sendCode('#reset-email','#reset-code-btn','/api/auth/password/code')">获取验证码</button>
            </div>
          </label>
          <label class="field"><span>新密码</span>
            <div class="input-wrap">${ico("lock")}<input id="reset-password" type="password" autocomplete="new-password" maxlength="64" required placeholder="8-64 位，含字母和数字">
              <button type="button" class="pw-toggle" aria-label="显示密码" onclick="togglePw('reset-password', this)">${ico("eye")}</button>
            </div>
          </label>
          <label class="field"><span>确认新密码</span>
            <div class="input-wrap">${ico("lock")}<input id="reset-password2" type="password" autocomplete="new-password" maxlength="64" required placeholder="再次输入新密码"></div>
          </label>
          <button id="reset-btn" class="btn btn-primary btn-lg btn-block" type="submit">${hasPw ? "确认重置并登录" : "设置密码并登录"}</button>
        </form>
        <p class="auth-note">${ico("shield")} 验证码仅用于本次邮箱验证，重置后旧密码立即失效</p>
        <p class="auth-switch"><a href="${backHref}">${loggedIn ? "返回个人中心" : "返回登录"}</a>${loggedIn ? "" : ` · 还没有账号？<a href="${registerHref}">立即注册</a>`}</p>
      </div>
    </div>
  </div>`;
}
async function doResetPassword(e) {
  e.preventDefault();
  const email = ($("#reset-email") && $("#reset-email").value.trim()) || "";
  const code = ($("#reset-code") && $("#reset-code").value.trim()) || "";
  const p1 = ($("#reset-password") && $("#reset-password").value) || "";
  const p2 = ($("#reset-password2") && $("#reset-password2").value) || "";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    toast("请输入正确的邮箱", "err");
    return false;
  }
  if (!/^\d{6}$/.test(code)) {
    toast("请输入 6 位验证码", "err");
    return false;
  }
  if (p1.length < 8 || p1.length > 64) {
    toast("密码长度需为 8-64 位", "err");
    return false;
  }
  if (!/[A-Za-z]/.test(p1) || !/\d/.test(p1)) {
    toast("密码需同时包含字母和数字", "err");
    return false;
  }
  if (p1 !== p2) {
    toast("两次输入的密码不一致", "err");
    return false;
  }
  const btn = $("#reset-btn");
  const label = btn ? btn.textContent : "";
  if (btn) {
    btn.disabled = true;
    btn.textContent = "提交中…";
  }
  try {
    const r = await api("/api/auth/password/reset", { method: "POST", body: { email, code, password: p1 } });
    const next = state.resetNext || "#/me";
    state.resetNext = "";
    completeAuth(r, "password", next);
    toast("密码已更新，已自动登录", "ok");
  } catch (err) {
    if (btn) {
      btn.disabled = false;
      btn.textContent = label;
    }
    toast(err.message, "err");
  }
  return false;
}
function registerPage(next) {
  setTitle("注册账号");
  clearInterval(state.codeTimer);
  state.codeTimer = null;
  state.routeSeq++;
  state.registerNext = safeNext(next);
  const loginHref = `#/login${state.registerNext ? `?next=${encodeURIComponent(state.registerNext)}` : ""}`;
  const emailVal = esc(state.lastEmail || "");
  $("#app").innerHTML = `
  <div class="auth-wrap">
    <div class="auth-card">
      <div class="auth-side">
        <div class="auth-brand"><img class="logo-mark" src="logo.png?v=2" alt="" width="42" height="40"><span>Luna<b>Sol</b></span></div>
        <h2>创建 LunaSol 账号</h2>
        <p>注册时需要验证邮箱并设置登录密码，之后每次登录直接输入邮箱和密码即可，无需再等验证码。</p>
        <ul class="auth-points">
          <li>${ico("check")} 绑定邮箱并设置登录密码</li>
          <li>${ico("check")} 密码 8-64 位，需同时包含字母和数字</li>
          <li>${ico("check")} 积分、解锁与收藏云端同步</li>
        </ul>
      </div>
      <div class="auth-form-panel">
        <h1>立即注册</h1>
        <p class="auth-sub">验证邮箱并设置登录密码${state.registerNext ? "，注册后自动返回上一页" : ""}</p>
        <form onsubmit="return doRegister(event)" novalidate>
          <label class="field"><span>邮箱</span>
            <div class="input-wrap">${ico("mail")}<input id="reg-email" type="email" inputmode="email" autocomplete="email" required placeholder="name@example.com" value="${emailVal}"></div>
          </label>
          <label class="field"><span>邮箱验证码</span>
            <div class="code-row">
              <div class="input-wrap">${ico("shield")}<input id="reg-code" inputmode="numeric" autocomplete="one-time-code" maxlength="6" required placeholder="6 位验证码"></div>
              <button type="button" id="reg-code-btn" class="btn btn-ghost send-code" onclick="sendCode('#reg-email','#reg-code-btn','/api/auth/email-code')">获取验证码</button>
            </div>
          </label>
          <label class="field"><span>登录密码</span>
            <div class="input-wrap">${ico("lock")}<input id="reg-password" type="password" autocomplete="new-password" maxlength="64" required placeholder="8-64 位，含字母和数字">
              <button type="button" class="pw-toggle" aria-label="显示密码" onclick="togglePw('reg-password', this)">${ico("eye")}</button>
            </div>
          </label>
          <label class="field"><span>确认登录密码</span>
            <div class="input-wrap">${ico("lock")}<input id="reg-password2" type="password" autocomplete="new-password" maxlength="64" required placeholder="再次输入登录密码"></div>
          </label>
          <button id="reg-btn" class="btn btn-primary btn-lg btn-block" type="submit">注册并登录</button>
        </form>
        <p class="auth-note">${ico("shield")} 密码加密保存，注册后可使用邮箱密码登录</p>
        <p class="auth-switch">已有账号？<a href="${loginHref}">返回登录</a></p>
        <p class="auth-consent">注册即表示你已阅读并同意 <a href="#/terms">《用户协议》</a> 与 <a href="#/privacy">《隐私政策》</a></p>
      </div>
    </div>
  </div>`;
}
async function doRegister(e) {
  e.preventDefault();
  const email = ($("#reg-email") && $("#reg-email").value.trim()) || "";
  const code = ($("#reg-code") && $("#reg-code").value.trim()) || "";
  const p1 = ($("#reg-password") && $("#reg-password").value) || "";
  const p2 = ($("#reg-password2") && $("#reg-password2").value) || "";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    toast("请输入正确的邮箱", "err");
    return false;
  }
  if (!/^\d{6}$/.test(code)) {
    toast("请输入 6 位验证码", "err");
    return false;
  }
  if (p1.length < 8 || p1.length > 64) {
    toast("密码长度需为 8-64 位", "err");
    return false;
  }
  if (!/[A-Za-z]/.test(p1) || !/\d/.test(p1)) {
    toast("密码需同时包含字母和数字", "err");
    return false;
  }
  if (p1 !== p2) {
    toast("两次输入的密码不一致", "err");
    return false;
  }
  const btn = $("#reg-btn");
  if (btn) {
    btn.disabled = true;
    btn.textContent = "注册中…";
  }
  try {
    const r = await api("/api/auth/register", { method: "POST", body: { email, code, password: p1 } });
    const next = state.registerNext || "#/me";
    state.registerNext = "";
    completeAuth(r, "password", next);
    toast("注册成功，已自动登录", "ok");
  } catch (err) {
    if (btn) {
      btn.disabled = false;
      btn.textContent = "注册并登录";
    }
    toast(err.message, "err");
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
  toast("已退出", "ok");
  location.hash = "#/";
}

/* ---------------- 个人中心 ---------------- */

async function me(orderId) {
  const seq = ++state.routeSeq;
  setTitle("个人中心");
  clearInterval(state.pollTimer);
  if (!state.user) return goLogin("#/me");
  $("#app").innerHTML = loadingBlock("加载个人中心…");
  try {
    const r = await api("/api/me");
    state.user = r.user;
  } catch (e) {
    if (seq !== state.routeSeq) return;
    if (e.status === 401 || !state.user) return goLogin("#/me");
    toast(e.message, "err");
  }
  if (seq !== state.routeSeq) return;
  authbar();
  const u = state.user;
  if (!u) return goLogin("#/me");
  const ts = state.catalog.templates;
  const unlockedTs = ts.filter((t) => unlocked(t));
  const favTs = ts.filter((t) => (u.favs || []).includes(t.id));
  const orders = u.orders || [];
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
      <div class="avatar avatar-lg">${avatarInner(u)}</div>
      <div>
        <div class="profile-email">${esc(displayName(u))}</div>
        ${u.nickname ? `<div class="profile-email-sub">${esc(u.email)}</div>` : ""}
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
      <a class="btn btn-ghost" href="#/account">${ico("user")} 账户信息</a>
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
/* ---------------- 账户信息 ---------------- */

async function accountPage() {
  const seq = ++state.routeSeq;
  setTitle("账户信息");
  clearInterval(state.pollTimer);
  if (!state.user) return goLogin("#/account");
  $("#app").innerHTML = loadingBlock("加载账户信息…");
  try {
    const r = await api("/api/me");
    state.user = r.user;
  } catch (e) {
    if (seq !== state.routeSeq) return;
    if (e.status === 401 || !state.user) return goLogin("#/account");
    toast(e.message, "err");
  }
  if (seq !== state.routeSeq) return;
  authbar();
  const u = state.user;
  if (!u) return goLogin("#/account");
  renderAccountPage(u);
}

function renderAccountPage(u) {
  const email = u.email || "";
  $("#app").innerHTML = `
  <section class="section account-section">
    <div class="section-head">
      <div><h2>账户信息</h2><p>头像、用户名与账号安全设置</p></div>
      <a class="btn btn-ghost btn-sm" href="#/me">返回个人中心</a>
    </div>
    <div class="account-card">
      <div class="account-row">
        <div class="avatar avatar-xl" id="acc-avatar">${avatarInner(u)}</div>
        <div class="account-row-main">
          <strong>头像</strong>
          <p>支持 JPG / PNG / WebP / GIF / AVIF，最大 5MB，建议使用 1:1 方形图片</p>
          <div class="account-avatar-actions">
            <input type="file" id="acc-avatar-file" accept="image/jpeg,image/png,image/webp,image/gif,image/avif" hidden onchange="uploadAvatar(this)">
            <button class="btn btn-ghost btn-sm" type="button" onclick="document.querySelector('#acc-avatar-file').click()">${ico("upload")} 更换头像</button>
            ${u.avatar ? `<button class="btn btn-ghost btn-sm" type="button" onclick="clearAvatar()">恢复默认头像</button>` : ""}
          </div>
        </div>
      </div>
      <div class="account-divider"></div>
      <form class="account-form" onsubmit="return saveAccountProfile(event)" novalidate>
        <label class="field"><span>用户名</span>
          <div class="input-wrap">${ico("user")}<input id="acc-nickname" maxlength="24" autocomplete="nickname" placeholder="设置后显示在个人中心与右上角，留空显示邮箱" value="${esc(u.nickname || "")}"></div>
        </label>
        <label class="field"><span>邮箱（登录账号，不可修改）</span>
          <div class="input-wrap">${ico("mail")}<input id="acc-email" type="email" value="${esc(email)}" readonly></div>
        </label>
        <div class="account-form-actions">
          <button id="acc-save" class="btn btn-primary" type="submit">保存修改</button>
        </div>
      </form>
    </div>
  </section>
  <section class="section">
    <div class="section-head"><div><h2>账号安全</h2><p>登录密码与邮箱验证</p></div></div>
    <div class="security-card">
      <div class="security-main">
        <span class="security-ico">${ico("shield")}</span>
        <div>
          <strong>${u.hasPassword ? "已设置登录密码" : "尚未设置登录密码"}</strong>
          <p>${
            u.hasPassword
              ? "可直接用邮箱 + 密码登录；修改密码前需验证邮箱验证码"
              : "当前仅支持邮箱验证码登录；验证邮箱后设置密码，以后登录无需再收验证码"
          }</p>
        </div>
      </div>
      <a class="btn ${u.hasPassword ? "btn-ghost" : "btn-primary"} btn-sm" href="#/reset-password?next=%23%2Faccount">${
        u.hasPassword ? "修改密码" : "设置密码"
      }</a>
    </div>
  </section>`;
}

async function uploadAvatar(input) {
  const file = input.files && input.files[0];
  if (!file) return;
  if (file.size > 5 * 1024 * 1024) {
    toast("图片不能超过 5MB", "err");
    input.value = "";
    return;
  }
  const fd = new FormData();
  fd.append("file", file);
  const btn = input.closest(".account-avatar-actions")?.querySelector("button");
  if (btn) btn.disabled = true;
  try {
    const r = await api("/api/me/avatar", { method: "POST", body: fd });
    state.user = r.user || state.user;
    authbar();
    toast("头像已更新", "ok");
    renderAccountPage(state.user);
  } catch (e) {
    toast(e.message, "err");
    if (btn) btn.disabled = false;
    input.value = "";
  }
}

async function clearAvatar() {
  const nickEl = $("#acc-nickname");
  const nickname = (nickEl && nickEl.value.trim()) || "";
  try {
    const r = await api("/api/me/profile", { method: "PUT", body: { nickname, clearAvatar: true } });
    state.user = r.user;
    authbar();
    toast("已恢复默认头像", "ok");
    renderAccountPage(state.user);
  } catch (e) {
    toast(e.message, "err");
  }
}

async function saveAccountProfile(e) {
  e.preventDefault();
  const el = $("#acc-nickname");
  const nickname = (el && el.value.trim()) || "";
  if ([...nickname].length > 24) {
    toast("用户名最多 24 个字符", "err");
    return false;
  }
  if (/[<>]/.test(nickname)) {
    toast("用户名不能包含 < 或 >", "err");
    return false;
  }
  const btn = $("#acc-save");
  if (btn) {
    btn.disabled = true;
    btn.textContent = "保存中…";
  }
  try {
    const r = await api("/api/me/profile", { method: "PUT", body: { nickname } });
    state.user = r.user;
    authbar();
    toast("已保存", "ok");
    renderAccountPage(state.user);
  } catch (err) {
    toast(err.message, "err");
    if (btn) {
      btn.disabled = false;
      btn.textContent = "保存修改";
    }
  }
  return false;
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
        toast("支付成功，已到账", "ok");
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
  )}</p><a class="btn btn-primary" href="${esc(loginHref("#/admin"))}">用管理员邮箱登录</a></div>`;
}
async function admin() {
  const seq = ++state.routeSeq;
  setTitle("后台管理");
  if (!state.user) return adminNotice("请先使用管理员邮箱登录");
  if (!state.user.isAdmin) return adminNotice(`当前账号（${state.user.email}）无管理员权限`);
  const prev = state.admin || {};
  if (!state.admin) $("#app").innerHTML = loadingBlock("加载后台数据…");
  try {
    const [tplRes, catRes, ordRes, userRes, catalog] = await Promise.all([
      api("/api/admin/templates"),
      api("/api/admin/categories"),
      api("/api/admin/orders"),
      api("/api/admin/users"),
      api("/api/catalog"),
    ]);
    if (seq !== state.routeSeq) return;
    state.catalog = catalog;
    state.admin = {
      templates: tplRes.templates,
      categories: catRes.categories,
      orders: ordRes.orders,
      users: userRes.users || [],
      userSummary: userRes.summary || null,
      tab: prev.tab || "templates",
      editingTpl: null,
      editingCat: null,
      tplDraft: null,
      draftNote: "",
      tplQuery: prev.tplQuery || "",
      tplCat: "",
      orderQuery: "",
      orderStatus: "",
      userQuery: "",
      userFilter: "",
      coverUploading: false,
    };
    if (state.admin.tab === "templates") {
      const savedDraft = loadTplDraft();
      if (savedDraft) {
        state.admin.tplDraft = savedDraft;
        state.admin.draftNote = "已恢复上次未发布的模板草稿，发布后自动清除";
      }
    }
    renderAdmin();
  } catch (e) {
    if (seq !== state.routeSeq) return;
    if (e.status === 401) return goLogin("#/admin");
    $("#app").innerHTML = errorCard("加载失败", e.message, '<button class="btn btn-ghost" onclick="admin()">重试</button>');
  }
}
function setAdminTab(tab) {
  if (!state.admin || state.admin.tab === tab) return;
  state.admin.tab = tab;
  renderAdmin();
}
function renderAdmin() {
  const { templates, categories, orders, users, userSummary, tab } = state.admin;
  const paidCount = orders.filter((o) => o.status === "paid").length;
  const totalUnlocks = templates.reduce((s, t) => s + (t.unlocks || 0), 0);
  const totalFavs = templates.reduce((s, t) => s + (t.favs || 0), 0);
  const withCover = templates.filter((t) => t.cover).length;
  const autoCover = templates.filter((t) => !t.cover && collageImagesFromItems(t.items).length).length;
  const userCount = (userSummary && userSummary.total) || users.length;
  $("#app").innerHTML = `
  <div class="page-head admin-head">
    <div><span class="eyebrow small"><span class="dot"></span>Admin Console</span><h1>内容后台</h1><p>管理员 ${esc(
      state.user.email,
    )} · 模板发布、注册用户、分类与订单管理</p></div>
    <div class="admin-head-actions">
      <button class="btn btn-ghost btn-sm" type="button" onclick="admin()">${ico("refresh")} 刷新</button>
      <a class="btn btn-ghost btn-sm" href="#/category/all">${ico("eye")} 查看前台</a>
    </div>
  </div>
  <div class="stat-grid admin-stats">
    <div class="stat-card"><div class="stat-top"><span>模板总数</span><i class="stat-ico">${ico("box")}</i></div><strong>${templates.length}</strong><small>${withCover} 个自定义封面${autoCover ? ` · ${autoCover} 个自动拼图` : ""}</small></div>
    <div class="stat-card"><div class="stat-top"><span>注册用户</span><i class="stat-ico">${ico("user")}</i></div><strong>${userCount}</strong><small>已设密码 ${(userSummary && userSummary.hasPassword) || 0} · 永久会员 ${(userSummary && userSummary.forever) || 0}</small></div>
    <div class="stat-card"><div class="stat-top"><span>订单总数</span><i class="stat-ico">${ico("coin")}</i></div><strong>${orders.length}</strong><small>已支付 ${paidCount} 笔</small></div>
    <div class="stat-card"><div class="stat-top"><span>累计解锁</span><i class="stat-ico">${ico("unlock")}</i></div><strong>${totalUnlocks}</strong><small>累计收藏 ${totalFavs}</small></div>
  </div>
  <div class="admin-tabs" role="tablist">
    <button type="button" role="tab" class="${tab === "templates" ? "on" : ""}" onclick="setAdminTab('templates')">${ico("box")} 模板管理<span class="tab-count">${templates.length}</span></button>
    <button type="button" role="tab" class="${tab === "users" ? "on" : ""}" onclick="setAdminTab('users')">${ico("user")} 用户管理<span class="tab-count">${userCount}</span></button>
    <button type="button" role="tab" class="${tab === "categories" ? "on" : ""}" onclick="setAdminTab('categories')">${ico("sparkle")} 分类管理<span class="tab-count">${categories.length}</span></button>
    <button type="button" role="tab" class="${tab === "orders" ? "on" : ""}" onclick="setAdminTab('orders')">${ico("clock")} 订单管理<span class="tab-count">${orders.length}</span></button>
  </div>
  ${
    tab === "templates"
      ? `<div class="tpl-layout">
    <aside class="admin-panel tpl-side">
      <div class="tpl-side-head">
        <div><h3>模板库</h3><p id="tpl-count-text">${tplCountText()}</p></div>
        <button class="btn btn-dark btn-sm" type="button" onclick="newTpl()">${ico("plus")} 新建模板</button>
      </div>
      <div class="tpl-filters">
        <div class="inline-search">${ico("search")}<input id="tpl-q" type="search" placeholder="搜索标题 / 分类 / 标签" value="${esc(
          state.admin.tplQuery,
        )}" oninput="setTplQuery(this.value)" autocomplete="off"></div>
        <select id="tpl-cat-filter" aria-label="按分类筛选" onchange="setTplCat(this.value)"><option value="">全部分类</option>${categories
          .map((c) => `<option value="${esc(c.id)}" ${state.admin.tplCat === c.id ? "selected" : ""}>${esc(c.icon ? c.icon + " " : "")}${esc(c.name)}</option>`)
          .join("")}</select>
      </div>
      <div class="tpl-list" id="tpl-list">${tplListHtml()}</div>
    </aside>
    <section class="admin-panel tpl-editor" id="tpl-editor">${tplEditorHtml()}</section>
  </div>`
      : tab === "users"
        ? usersTabHtml()
        : tab === "categories"
          ? `<div class="cat-layout">
    <section class="admin-panel">
      <div class="panel-head"><div><h3>分类列表</h3><p>共 ${categories.length} 个分类 · 有模板的分类不可删除</p></div><button class="btn btn-dark btn-sm" type="button" onclick="resetCatForm()">${ico(
        "plus",
      )} 新增分类</button></div>
      <div class="cat-list" id="cat-list">${catListHtml()}</div>
    </section>
    <section class="admin-panel" id="cat-editor">${catEditorHtml()}</section>
  </div>`
          : orderTabHtml()
  }`;
}

/* ---- 模板列表 / 编辑器 ---- */

function tplCountText() {
  if (!state.admin) return "";
  const total = state.admin.templates.length;
  const n = filteredTemplates().length;
  return n === total ? `共 ${total} 个模板` : `筛选出 ${n} / ${total} 个模板`;
}
function filteredTemplates() {
  const a = state.admin;
  if (!a) return [];
  const q = a.tplQuery.trim().toLowerCase();
  return a.templates.filter((t) => {
    if (a.tplCat && t.cat !== a.tplCat) return false;
    if (!q) return true;
    return `${t.title} ${t.catName} ${tagsOf(t).join(" ")}`.toLowerCase().includes(q);
  });
}
function tplListHtml() {
  const a = state.admin;
  const list = filteredTemplates();
  if (!list.length) {
    return `<div class="tpl-empty">${ico("image")}<p>没有符合条件的模板</p><button type="button" class="btn btn-ghost btn-xs" onclick="newTpl()">新建模板</button></div>`;
  }
  return list
    .map((t) => {
      const src = mediaUrl(t.cover);
      const autoImgs = src ? [] : collageImagesFromItems(t.items);
      const thumbInner = src
        ? `<img src="${esc(src)}" alt="" loading="lazy">`
        : autoImgs.length
          ? collageHtml(autoImgs)
          : esc(t.icon || "");
      return `<div class="tpl-item${a.editingTpl === t.id ? " on" : ""}">
        <button type="button" class="tpl-item-main" onclick="editTpl(${t.id})">
          <span class="tpl-thumb" style="${coverBg(t)}">${thumbInner}</span>
          <span class="tpl-info">
            <strong>${esc(t.title)}</strong>
            <small>${esc(t.catName)} · ${esc(ratioLabel(t.ratio))} · ${t.points} 积分</small>
            ${tagsOf(t).length ? `<small class="tpl-tags">${tagsOf(t).slice(0, 4).map((x) => `#${esc(x)}`).join(" ")}</small>` : ""}
            <small class="tpl-stats">解锁 ${t.unlocks} · 收藏 ${t.favs}</small>
          </span>
        </button>
        <div class="tpl-item-actions">
          <a class="icon-btn" href="#/template/${t.id}" target="_blank" rel="noopener" title="前台预览" aria-label="前台预览">${ico("eye")}</a>
          <button type="button" class="icon-btn danger" onclick="delTpl(${t.id})" title="删除模板" aria-label="删除模板">${ico("trash")}</button>
        </div>
      </div>`;
    })
    .join("");
}
function refreshTplList() {
  const box = $("#tpl-list");
  if (box) box.innerHTML = tplListHtml();
  const count = $("#tpl-count-text");
  if (count) count.textContent = tplCountText();
}
function setTplQuery(v) {
  if (!state.admin) return;
  state.admin.tplQuery = v;
  refreshTplList();
}
function setTplCat(v) {
  if (!state.admin) return;
  state.admin.tplCat = v;
  refreshTplList();
}
function commonTags() {
  const a = state.admin;
  if (!a) return [];
  return tagCounts(a.templates)
    .slice(0, 10)
    .map(([name]) => name);
}
function blankTplItem() {
  return { title: "", image: "", promptZh: "", promptEn: "", params: "", tips: "" };
}

function itemParamChipsHtml(ratio) {
  return paramSugsFor(ratio)
    .map((x) => `<button type="button" class="chip" data-param="${esc(x)}" onclick="addItemParam(this)">${esc(x)}</button>`)
    .join("");
}

function tplItemCardHtml(it, i, ratio) {
  const x = it || {};
  const image = x.image || "";
  const src = mediaUrl(image);
  return `<div class="item-card" data-item>
    <div class="item-head">
      <strong>条目 <span class="item-no">${String(i + 1).padStart(2, "0")}</span></strong>
      <div class="item-ops">
        <button type="button" class="btn btn-ghost btn-xs" onclick="moveTplItem(this,-1)" title="上移">上移</button>
        <button type="button" class="btn btn-ghost btn-xs" onclick="moveTplItem(this,1)" title="下移">下移</button>
        <button type="button" class="btn btn-ghost btn-xs item-del" onclick="removeTplItem(this)" title="删除条目">${ico("trash")} 删除</button>
      </div>
    </div>
    <div class="item-body">
      <div class="item-img-col">
        <div class="item-img-preview">${
          src ? `<img src="${esc(src)}" alt="条目图片预览">` : '<span class="muted">暂无图片</span>'
        }</div>
        <input type="file" class="item-file" accept="image/jpeg,image/png,image/webp,image/gif,image/avif" hidden onchange="uploadItemFile(this)">
        <button type="button" class="btn btn-ghost btn-xs item-upload-btn" onclick="this.closest('.item-card').querySelector('.item-file').click()">${ico("upload")} 上传图片</button>
        <input class="ti-image" maxlength="500" placeholder="图片链接 /api/media/…" aria-label="条目图片地址" value="${esc(image)}" oninput="onItemImageInput(this)">
      </div>
      <div class="item-fields">
        <label class="field"><span>小标题（可选）</span><input class="ti-title" maxlength="60" placeholder="如：白底主图 / 场景图" value="${esc(x.title || "")}"></label>
        <label class="field"><span>中文提示词 <em>*</em></span><textarea class="ti-zh" maxlength="20000" rows="4" placeholder="填写这张图对应的中文提示词…">${esc(x.promptZh || "")}</textarea></label>
        <label class="field"><span>英文提示词</span><textarea class="ti-en" maxlength="20000" rows="3" placeholder="填写这张图对应的英文提示词（可选）…">${esc(x.promptEn || "")}</textarea></label>
        <div class="item-two">
          <div class="field"><span>参数建议<small class="field-hint">点击快捷项可追加</small></span>
            <textarea class="ti-params" maxlength="5000" rows="2" aria-label="条目参数建议" placeholder="如：比例 1:1 / 写实摄影 / 柔和光影">${esc(x.params || "")}</textarea>
            <div class="quick-chips item-chips">${itemParamChipsHtml(ratio)}</div>
          </div>
          <label class="field"><span>使用技巧</span><textarea class="ti-tips" maxlength="5000" rows="2" placeholder="这张图的使用技巧…">${esc(x.tips || "")}</textarea></label>
        </div>
      </div>
    </div>
  </div>`;
}

function readTplItems() {
  return [...document.querySelectorAll("#tpl-items > .item-card")].map((card) => ({
    title: (card.querySelector(".ti-title")?.value || "").trim(),
    image: (card.querySelector(".ti-image")?.value || "").trim(),
    promptZh: card.querySelector(".ti-zh")?.value || "",
    promptEn: card.querySelector(".ti-en")?.value || "",
    params: card.querySelector(".ti-params")?.value || "",
    tips: card.querySelector(".ti-tips")?.value || "",
  }));
}

function updateTplItemsMeta() {
  const box = $("#tpl-items");
  if (!box) return;
  const cards = [...box.querySelectorAll(":scope > .item-card")];
  const cnt = $("#tpl-items-count");
  if (cnt) cnt.textContent = `共 ${cards.length} 条`;
  cards.forEach((card, i) => {
    const no = card.querySelector(".item-no");
    if (no) no.textContent = String(i + 1).padStart(2, "0");
  });
}

function writeTplItems(items) {
  const box = $("#tpl-items");
  if (!box) return;
  const ratio = $("#t-ratio") ? $("#t-ratio").value : "";
  const list = items && items.length ? items : [blankTplItem()];
  box.innerHTML = list.map((it, i) => tplItemCardHtml(it, i, ratio)).join("");
  updateTplItemsMeta();
  refreshCoverAutoCollage();
}

function addTplItem() {
  const items = readTplItems();
  if (items.length >= 200) return toast("最多 200 条提示词", "warn");
  items.push(blankTplItem());
  writeTplItems(items);
  scheduleDraftSave();
  const cards = document.querySelectorAll("#tpl-items > .item-card");
  const last = cards[cards.length - 1];
  if (last) last.scrollIntoView({ behavior: "smooth", block: "nearest" });
  const zh = last && last.querySelector(".ti-zh");
  if (zh) zh.focus({ preventScroll: true });
}

function removeTplItem(btn) {
  const cards = [...document.querySelectorAll("#tpl-items > .item-card")];
  const card = btn.closest(".item-card");
  const idx = cards.indexOf(card);
  if (idx < 0) return;
  const items = readTplItems();
  const cur = items[idx] || {};
  const hasContent = !!(cur.title || cur.image || cur.promptZh.trim() || cur.promptEn.trim() || cur.params.trim() || cur.tips.trim());
  if (cards.length <= 1) {
    writeTplItems([blankTplItem()]);
    scheduleDraftSave();
    return;
  }
  if (hasContent && !confirm(`确认删除条目 ${idx + 1}？`)) return;
  items.splice(idx, 1);
  writeTplItems(items);
  scheduleDraftSave();
  toast("条目已删除", "ok");
}

function moveTplItem(btn, dir) {
  const cards = [...document.querySelectorAll("#tpl-items > .item-card")];
  const card = btn.closest(".item-card");
  const idx = cards.indexOf(card);
  const next = idx + dir;
  if (idx < 0 || next < 0 || next >= cards.length) return;
  const items = readTplItems();
  const tmp = items[idx];
  items[idx] = items[next];
  items[next] = tmp;
  writeTplItems(items);
  scheduleDraftSave();
  const moved = document.querySelectorAll("#tpl-items > .item-card")[next];
  if (moved) moved.scrollIntoView({ behavior: "smooth", block: "nearest" });
}

function onItemImageInput(input) {
  const card = input.closest(".item-card");
  const prev = card && card.querySelector(".item-img-preview");
  if (prev) {
    const src = mediaUrl(input.value.trim());
    prev.innerHTML = src ? `<img src="${esc(src)}" alt="条目图片预览">` : '<span class="muted">暂无图片</span>';
  }
  refreshCoverAutoCollage();
  scheduleDraftSave();
}

async function uploadItemFile(input) {
  const file = input && input.files && input.files[0];
  if (input) input.value = "";
  if (!file) return;
  if (!COVER_TYPES.includes(file.type)) return toast("仅支持 JPG / PNG / WebP / GIF / AVIF 图片", "err");
  if (file.size > COVER_MAX_BYTES) return toast("图片不能超过 5MB", "err");
  const card = input.closest(".item-card");
  if (!card) return;
  const preview = card.querySelector(".item-img-preview");
  const btn = card.querySelector(".item-upload-btn");
  if (btn) btn.disabled = true;
  const fd = new FormData();
  fd.append("file", file);
  try {
    const res = await api("/api/admin/media", { method: "POST", body: fd });
    const urlInput = card.querySelector(".ti-image");
    if (urlInput) urlInput.value = res.url;
    if (preview) preview.innerHTML = `<img src="${esc(mediaUrl(res.url))}" alt="条目图片预览">`;
    refreshCoverAutoCollage();
    scheduleDraftSave();
    toast("图片上传成功", "ok");
  } catch (err) {
    if (err.status === 401) return goLogin("#/admin");
    toast(err.message, "err");
  } finally {
    if (btn) btn.disabled = false;
  }
}

function addItemParam(btn) {
  const card = btn.closest(".item-card");
  const el = card && card.querySelector(".ti-params");
  if (!el) return;
  const token = btn.dataset.param || "";
  const cur = el.value.trim();
  if (!token) return;
  if (cur.includes(token)) return toast("参数建议中已包含该项", "warn");
  el.value = cur ? `${cur.replace(/[\/／\s]+$/, "")} / ${token}` : token;
  scheduleDraftSave();
  el.focus();
}

function tplEditorHtml() {
  const a = state.admin;
  const editing = a.editingTpl ? a.templates.find((x) => x.id === a.editingTpl) : null;
  const draft = !editing ? a.tplDraft : null;
  const t = editing || draft || { points: 20, cat: a.categories[0] ? a.categories[0].id : "" };
  const tagVal = editing ? tagsOf(editing).join(", ") : draft && typeof draft.tagsRaw === "string" ? draft.tagsRaw : "";
  const catOpts = a.categories
    .map(
      (c) =>
        `<option value="${esc(c.id)}" ${t.cat === c.id ? "selected" : ""}>${esc(c.icon ? c.icon + " " : "")}${esc(c.name)}</option>`,
    )
    .join("");
  const cover = t.cover || "";
  const curRatio = t.ratio != null ? normalizeRatio(t.ratio) : catRecommendedRatio(t.cat);
  const ratioOpts = [`<option value="" ${curRatio === "" ? "selected" : ""}>原图比例（不裁切）</option>`]
    .concat(RATIO_PRESETS.map(([v, label]) => `<option value="${esc(v)}" ${curRatio === v ? "selected" : ""}>${esc(label)}</option>`))
    .join("");
  const tagSug = commonTags();
  const pointsVal = Number.isFinite(Number(t.points)) && Number(t.points) > 0 ? Number(t.points) : 20;
  let items;
  if (editing) {
    items = Array.isArray(editing.items) && editing.items.length
      ? editing.items
      : [{ title: "", image: editing.cover || "", promptZh: editing.promptZh || "", promptEn: editing.promptEn || "", params: editing.params || "", tips: editing.tips || "" }];
  } else if (draft && Array.isArray(draft.items) && draft.items.length) {
    items = draft.items;
  } else {
    items = [blankTplItem()];
  }
  const coverAutoImgs = cover ? [] : collageImagesFromItems(items);
  return `<form id="tpl-form" onsubmit="return saveTpl(event)" oninput="scheduleDraftSave()" onchange="scheduleDraftSave()" novalidate>
    <div class="editor-head">
      <div><h3>${editing ? `编辑模板 #${editing.id}` : "发布新模板"}</h3><p>${
        editing ? "保存后立即更新前台展示内容" : "填写基础信息、上传封面与整组提示词条目，发布后立即在前台可见"
      }</p>${!editing && a.draftNote ? `<p class="draft-note">${ico("check")} ${esc(a.draftNote)}</p>` : ""}</div>
      <div class="editor-head-actions">${
        editing
          ? `<a class="btn btn-ghost btn-sm" href="#/template/${editing.id}" target="_blank" rel="noopener">${ico("eye")} 预览</a><button type="button" class="btn btn-ghost btn-sm" onclick="cloneTpl()">${ico("copy")} 复制为新模板</button>`
          : ""
      }</div>
    </div>
    <div class="editor-section">
      <h4><span>01</span>基础信息</h4>
      <div class="form-grid">
        <label class="field span-2"><span>模板标题 <em>*</em></span><input id="t-title" required maxlength="100" placeholder="例如：电商主图 · 高转化模板" value="${esc(
          t.title || "",
        )}"></label>
        <div class="field span-2"><span>检索标签<small class="field-hint">用逗号或空格分隔，最多 10 个，每个不超过 12 字</small></span><input id="t-tags" aria-label="检索标签" maxlength="180" placeholder="如：电商, 主图, 高转化, 国潮" value="${esc(
          tagVal,
        )}">${
          tagSug.length
            ? `<div class="tag-suggest"><span>常用</span>${tagSug
                .map((x) => `<button type="button" class="tag-sug" data-tag="${esc(x)}" onclick="addTplTag(this.dataset.tag)">#${esc(x)}</button>`)
                .join("")}</div>`
            : ""
        }</div>
        <label class="field"><span>分类 <em>*</em></span><select id="t-cat" data-prev="${esc(t.cat || "")}" onchange="onTplCatChange(this)">${catOpts}</select></label>
        <label class="field"><span>积分价格 <em>*</em><small class="field-hint">按整组提示词数量与复杂度定价</small></span><input id="t-points" type="number" min="1" max="99999" step="1" required placeholder="如：60" value="${esc(
          pointsVal,
        )}"></label>
      </div>
      <p class="muted small">整组解锁价：用户一次扣除该模板标价的积分，即可查看本组全部图片对应的提示词；价格可随时在后台修改，不影响已解锁用户。</p>
    </div>
    <div class="editor-section">
      <h4><span>02</span>封面图</h4>
      <div class="cover-field">
        <div class="cover-drop${cover || coverAutoImgs.length ? " has-img" : ""}${coverAutoImgs.length ? " has-auto" : ""}" id="cover-drop" role="button" tabindex="0" aria-label="上传封面图"
          onclick="pickCover()" ondragover="coverDrag(event,true)" ondragleave="coverDrag(event,false)" ondrop="coverDrop(event)"
          onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();pickCover();}">
          <div class="cover-preview" id="cover-preview">${
            cover
              ? `<img src="${esc(mediaUrl(cover))}" alt="封面预览">`
              : coverAutoImgs.length
                ? collageHtml(coverAutoImgs)
                : `<div class="cover-empty">${ico("image")}<span>点击、拖拽或 Ctrl+V 粘贴图片</span></div>`
          }</div>
          <div class="cover-mask" id="cover-mask" hidden><span class="spinner"></span><span>上传中…</span></div>
        </div>
        <div class="cover-side">
          <div class="cover-btns">
            <button type="button" class="btn btn-dark btn-sm" onclick="pickCover()">${ico("upload")} 选择图片</button>
            <button type="button" class="btn btn-ghost btn-sm" onclick="clearCover()">移除</button>
          </div>
          <label class="field"><span>展示比例<small class="field-hint" id="ratio-hint">${esc(ratioHintText(t.cat))}</small></span>
            <select id="t-ratio" onchange="onRatioChange()">${ratioOpts}</select></label>
          <p class="cover-ratio-hint" id="cover-meta"></p>
          <p class="muted small">支持 JPG / PNG / WebP / GIF / AVIF，单张 ≤ 5MB，<strong>任意比例都可以上传</strong>；可按分类推荐选择展示比例，选「原图比例」则完整展示、不裁切。<strong>封面留空时，自动取本组前 4 张提示词图拼成 2×2 封面</strong>（不足 4 张按实际张数排布）；连图片也没有才使用分类图标与主题色占位。</p>
          <label class="field"><span>或填写图片链接</span><input id="t-cover" maxlength="500" placeholder="https://… 或 /api/media/…" value="${esc(
            cover,
          )}" oninput="setCoverPreview(this.value, true)"></label>
          <input type="file" id="t-cover-file" accept="image/jpeg,image/png,image/webp,image/gif,image/avif" hidden onchange="uploadCover(this)">
        </div>
      </div>
    </div>
    <div class="editor-section">
      <h4><span>03</span>提示词条目<small class="field-hint">一张图对应一条提示词，整组可包含多条（1 条 ~ 200 条）</small></h4>
      <div class="tpl-items" id="tpl-items">${items.map((it, i) => tplItemCardHtml(it, i, curRatio)).join("")}</div>
      <div class="tpl-items-foot">
        <button type="button" class="btn btn-ghost btn-sm" id="tpl-add-item" onclick="addTplItem()">${ico("plus")} 添加提示词条目</button>
        <span class="muted small" id="tpl-items-count">共 ${items.length} 条</span>
        <span class="muted small">前台按此处顺序展示，可上移 / 下移调整；草稿会自动暂存</span>
      </div>
    </div>
    <div class="editor-actions">
      <button class="btn btn-primary btn-lg" type="submit" id="tpl-save-btn">${ico("check")} ${editing ? "保存修改" : "发布模板"}</button>
      ${!editing ? `<button type="button" class="btn btn-ghost btn-lg" id="tpl-save-next" onclick="saveTpl(event, true)">${ico("plus")} 发布并继续新建</button>` : ""}
      <button type="button" class="btn btn-ghost" onclick="resetTplForm()">${editing ? "取消编辑" : "清空"}</button>
      <span class="muted small">保存后立即生效${!editing ? " · 编辑中自动暂存草稿" : ""}</span>
    </div>
  </form>`;
}
function paramSugsFor(ratio) {
  const r = normalizeRatio(ratio);
  return [...(r ? [`比例 ${r}`] : []), "写实摄影", "商业质感", "柔和光影", "留白构图", "4K 高清"];
}
function renderParamChips() {
  const sel = $("#t-ratio");
  const ratio = sel ? sel.value : "";
  document.querySelectorAll("#tpl-items .item-chips").forEach((box) => {
    box.innerHTML = itemParamChipsHtml(ratio);
  });
}
function renderTplEditor() {
  const box = $("#tpl-editor");
  if (box) box.innerHTML = tplEditorHtml();
  const cv = $("#t-cover");
  if (cv) setCoverPreview(cv.value.trim());
  else applyCoverRatioBox();
}
/* ---- 未发布草稿暂存（仅新建模板时） ---- */

const TPL_DRAFT_KEY = "ls_tpl_draft";
let tplDraftTimer = null;

function tplDraftValues() {
  const val = (id) => {
    const el = $(id);
    return el ? el.value : "";
  };
  return {
    title: val("#t-title"),
    cat: val("#t-cat"),
    tagsRaw: val("#t-tags"),
    ratio: val("#t-ratio"),
    points: val("#t-points"),
    cover: val("#t-cover"),
    items: typeof document !== "undefined" && $("#tpl-items") ? readTplItems() : [],
  };
}
function tplDraftHasContent(d) {
  if (!d) return false;
  const hasItem = Array.isArray(d.items) && d.items.some((it) => it && (String(it.promptZh || "").trim() || String(it.promptEn || "").trim() || String(it.image || "").trim() || String(it.title || "").trim()));
  return !!(String(d.title || "").trim() || hasItem || String(d.cover || "").trim());
}
function loadTplDraft() {
  try {
    const raw = localStorage.getItem(TPL_DRAFT_KEY);
    if (!raw) return null;
    const d = JSON.parse(raw);
    return tplDraftHasContent(d) ? d : null;
  } catch {
    return null;
  }
}
function persistTplDraft(d) {
  try {
    if (tplDraftHasContent(d)) localStorage.setItem(TPL_DRAFT_KEY, JSON.stringify(d));
    else localStorage.removeItem(TPL_DRAFT_KEY);
  } catch {
    /* 忽略存储失败 */
  }
}
function saveTplDraftNow() {
  if (!state.admin || state.admin.tab !== "templates" || state.admin.editingTpl) return;
  persistTplDraft(tplDraftValues());
}
function scheduleDraftSave() {
  if (!state.admin || state.admin.tab !== "templates" || state.admin.editingTpl) return;
  clearTimeout(tplDraftTimer);
  tplDraftTimer = setTimeout(saveTplDraftNow, 450);
}
function clearTplDraft() {
  clearTimeout(tplDraftTimer);
  try {
    localStorage.removeItem(TPL_DRAFT_KEY);
  } catch {
    /* 忽略存储失败 */
  }
}
function addTplTag(tag) {
  const input = $("#t-tags");
  if (!input) return;
  const cur = input.value.trim();
  const parts = cur
    ? cur
        .split(/[,，\s、]+/)
        .map((s) => s.replace(/^#+/, "").trim())
        .filter(Boolean)
    : [];
  if (parts.some((p) => p.toLowerCase() === String(tag).toLowerCase())) return toast("已包含该标签", "warn");
  if (parts.length >= 10) return toast("最多填写 10 个标签", "warn");
  parts.push(String(tag).replace(/^#+/, ""));
  input.value = parts.join(", ");
  scheduleDraftSave();
  input.focus();
}
function newTpl() {
  if (!state.admin) return;
  if (!state.admin.editingTpl) saveTplDraftNow();
  state.admin.editingTpl = null;
  const saved = loadTplDraft();
  state.admin.tplDraft = saved;
  state.admin.draftNote = saved ? "已恢复上次未发布的模板草稿，发布后自动清除" : "";
  refreshTplList();
  renderTplEditor();
  const title = $("#t-title");
  if (title) title.focus({ preventScroll: true });
  const editor = $("#tpl-editor");
  if (editor && window.innerWidth <= 980) editor.scrollIntoView({ behavior: "smooth", block: "start" });
}

/* ---- 封面上传 ---- */

const COVER_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif", "image/avif"];
const COVER_MAX_BYTES = 5 * 1024 * 1024;

function applyCoverRatioBox() {
  const drop = $("#cover-drop");
  if (!drop) return;
  const sel = $("#t-ratio");
  const css = ratioToCss(sel ? sel.value : "");
  if (css) drop.style.setProperty("--ratio", css);
  else drop.style.removeProperty("--ratio");
  drop.classList.toggle("cover-auto", !css);
}
function onTplCatChange(el) {
  if (!state.admin || !el) return;
  const prevCat = el.dataset.prev || "";
  const nextCat = el.value;
  const sel = $("#t-ratio");
  if (sel && !state.admin.editingTpl) {
    const cur = sel.value;
    if (!cur || cur === catRecommendedRatio(prevCat)) sel.value = catRecommendedRatio(nextCat);
  }
  el.dataset.prev = nextCat;
  const hint = $("#ratio-hint");
  if (hint) hint.textContent = ratioHintText(nextCat);
  applyCoverRatioBox();
  renderParamChips();
  const urlInput = $("#t-cover");
  const url = urlInput ? urlInput.value.trim() : "";
  if (url) coverRatioMeta(url);
  scheduleDraftSave();
}
function onRatioChange() {
  applyCoverRatioBox();
  renderParamChips();
  const urlInput = $("#t-cover");
  const url = urlInput ? urlInput.value.trim() : "";
  if (url) coverRatioMeta(url);
  scheduleDraftSave();
}
function ratioMatches(w, h, r) {
  const m = /^([1-9]\d?):([1-9]\d?)$/.exec(normalizeRatio(r));
  if (!m) return false;
  const base = Number(m[1]) / Number(m[2]);
  return Math.abs(w / h - base) / base <= 0.02;
}
function coverRatioMeta(url, autoApply = false) {
  const meta = $("#cover-meta");
  if (!meta) return;
  const src = mediaUrl(url);
  if (!src) {
    const imgs = autoCollageImages();
    if (imgs.length) {
      meta.textContent = `未上传封面：前台自动取前 ${imgs.length} 张提示词图生成拼图封面`;
      meta.className = "cover-ratio-hint ok";
    } else {
      meta.textContent = "";
      meta.className = "cover-ratio-hint";
    }
    return;
  }
  meta.textContent = "正在读取图片尺寸…";
  meta.className = "cover-ratio-hint";
  const img = new Image();
  img.onload = () => {
    const m = $("#cover-meta");
    if (!m) return;
    const w = img.naturalWidth;
    const h = img.naturalHeight;
    if (!w || !h) return;
    const detected = detectRatio(w, h);
    const sel = $("#t-ratio");
    if (autoApply && sel) {
      sel.value = detected;
      applyCoverRatioBox();
      renderParamChips();
      scheduleDraftSave();
    }
    const cur = sel ? sel.value : "";
    const g = gcd(w, h);
    const rw = w / g;
    const rh = h / g;
    const dimTxt = rw <= 40 && rh <= 40 ? `${rw}:${rh}` : `${(w / h).toFixed(2)}:1`;
    if (!cur) {
      m.textContent = `原图 ${w}×${h}（${dimTxt}）· 按原图比例展示，不裁切`;
      m.className = "cover-ratio-hint ok";
    } else if (ratioMatches(w, h, cur)) {
      m.textContent = `原图 ${w}×${h}（${dimTxt}）· 与所选 ${cur} 匹配`;
      m.className = "cover-ratio-hint ok";
    } else {
      m.textContent = `原图 ${w}×${h}（${dimTxt}）· 与所选 ${cur} 不同，前台会按 ${cur} 居中裁切，可改选「原图比例」或其他比例`;
      m.className = "cover-ratio-hint warn";
    }
  };
  img.onerror = () => {
    const m = $("#cover-meta");
    if (m) {
      m.textContent = "无法读取图片尺寸，请确认图片链接可访问";
      m.className = "cover-ratio-hint warn";
    }
  };
  img.src = src;
}
function setCoverPreview(url, autoRatio = false) {
  const preview = $("#cover-preview");
  const drop = $("#cover-drop");
  if (!preview || !drop) return;
  const src = mediaUrl(url);
  if (src) {
    preview.innerHTML = `<img src="${esc(src)}" alt="封面预览">`;
    drop.classList.add("has-img");
    drop.classList.remove("has-auto");
  } else {
    const imgs = autoCollageImages();
    if (imgs.length) {
      preview.innerHTML = collageHtml(imgs);
      drop.classList.add("has-img", "has-auto");
    } else {
      preview.innerHTML = `<div class="cover-empty">${ico("image")}<span>点击、拖拽或 Ctrl+V 粘贴图片</span></div>`;
      drop.classList.remove("has-img", "has-auto");
    }
  }
  applyCoverRatioBox();
  coverRatioMeta(url, autoRatio);
}
function autoCollageImages() {
  if (typeof document === "undefined" || !$("#tpl-items")) return [];
  return collageImagesFromItems(readTplItems());
}
function refreshCoverAutoCollage() {
  const input = $("#t-cover");
  if (!input || input.value.trim()) return;
  setCoverPreview("");
}
function pickCover() {
  if (state.admin && state.admin.coverUploading) return;
  const input = $("#t-cover-file");
  if (input) input.click();
}
function coverDrag(e, on) {
  if (!e) return;
  e.preventDefault();
  const drop = $("#cover-drop");
  if (drop) drop.classList.toggle("dragging", !!on);
}
function coverDrop(e) {
  if (!e) return;
  e.preventDefault();
  coverDrag(e, false);
  const file = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
  if (file) uploadCoverFile(file);
}
function clearCover() {
  if (state.admin && state.admin.coverUploading) return;
  const input = $("#t-cover");
  if (input) input.value = "";
  setCoverPreview("");
  scheduleDraftSave();
}
function uploadCover(input) {
  const file = input && input.files && input.files[0];
  if (input) input.value = "";
  if (file) uploadCoverFile(file);
}
async function uploadCoverFile(file) {
  if (!file) return;
  if (!COVER_TYPES.includes(file.type)) return toast("仅支持 JPG / PNG / WebP / GIF / AVIF 图片", "err");
  if (file.size > COVER_MAX_BYTES) return toast("图片不能超过 5MB", "err");
  const a = state.admin;
  if (!a || a.coverUploading) return;
  a.coverUploading = true;
  const prev = $("#t-cover") ? $("#t-cover").value : "";
  const drop = $("#cover-drop");
  const mask = $("#cover-mask");
  const blob = URL.createObjectURL(file);
  setCoverPreview(blob);
  if (mask) mask.hidden = false;
  if (drop) drop.classList.add("uploading");
  const fd = new FormData();
  fd.append("file", file);
  try {
    const res = await api("/api/admin/media", { method: "POST", body: fd });
    if (!state.admin || state.admin !== a) return;
    const input = $("#t-cover");
    if (input) input.value = res.url;
    setCoverPreview(res.url, true);
    scheduleDraftSave();
    toast("封面上传成功", "ok");
  } catch (err) {
    if (state.admin === a) setCoverPreview(prev);
    if (err.status === 401) return goLogin("#/admin");
    toast(err.message, "err");
  } finally {
    URL.revokeObjectURL(blob);
    a.coverUploading = false;
    if (mask) mask.hidden = true;
    if (drop) drop.classList.remove("uploading");
  }
}

/* ---- 分类管理 ---- */

function catListHtml() {
  const { categories, editingCat } = state.admin;
  if (!categories.length) return `<div class="tpl-empty">${ico("sparkle")}<p>暂无分类，点击右上角新增</p></div>`;
  return categories
    .map(
      (c) => `<div class="cat-item${editingCat === c.id ? " on" : ""}">
        <span class="cat-badge" style="background:${safeColor(c.color)}">${esc(c.icon || "◆")}</span>
        <span class="cat-meta"><strong>${esc(c.name)}</strong><small><code>${esc(c.id)}</code> · 排序 ${c.sortOrder} · ${c.templateCount} 个模板</small></span>
        <button type="button" class="icon-btn" onclick="editCat('${esc(c.id)}')" title="编辑分类" aria-label="编辑分类">${ico("edit")}</button>
        <button type="button" class="icon-btn danger" onclick="delCat('${esc(c.id)}')" title="${c.templateCount > 0 ? "有模板的分类不可删除" : "删除分类"}" aria-label="删除分类" ${
          c.templateCount > 0 ? "disabled" : ""
        }>${ico("trash")}</button>
      </div>`,
    )
    .join("");
}
function catEditorHtml() {
  const a = state.admin;
  const editing = a.editingCat ? a.categories.find((c) => c.id === a.editingCat) : null;
  const c = editing || {};
  return `<form onsubmit="return saveCat(event)" novalidate>
    <div class="editor-head">
      <div><h3>${editing ? `编辑分类 #${editing.id}` : "新增分类"}</h3><p>${
        editing ? "分类标识创建后不可修改，名称、图标与颜色可随时调整" : "分类标识创建后不可修改；排序越小越靠前"
      }</p></div>
      ${editing ? `<button type="button" class="btn btn-ghost btn-sm" onclick="resetCatForm()">${ico("plus")} 新增分类</button>` : ""}
    </div>
    <div class="form-grid">
      <label class="field span-2"><span>分类标识（2–32 位小写字母 / 数字 / -）</span><input id="c-id" ${
        editing ? "disabled" : ""
      } required placeholder="如：poster" maxlength="32" value="${esc(c.id || "")}"></label>
      <label class="field"><span>分类名称 <em>*</em></span><input id="c-name" required maxlength="30" placeholder="如：海报设计" value="${esc(
        c.name || "",
      )}"></label>
      <label class="field"><span>图标（emoji）</span><input id="c-icon" maxlength="16" placeholder="如：🎨" value="${esc(c.icon || "")}"></label>
      <label class="field"><span>颜色</span><div class="color-field"><input id="c-color" maxlength="16" placeholder="#f59e0b" value="${esc(
        c.color || "",
      )}" oninput="syncCatColor(this.value)"><input id="c-color-pick" type="color" aria-label="选择颜色" value="${safeColor(
        c.color || "#f59e0b",
      )}" oninput="document.getElementById('c-color').value=this.value"></div></label>
      <label class="field"><span>排序（可留空）</span><input id="c-sort" type="number" min="0" max="9999" placeholder="数字越小越靠前" value="${
        c.sortOrder == null ? "" : esc(c.sortOrder)
      }"></label>
    </div>
    <div class="editor-actions">
      <button class="btn btn-primary" type="submit">${ico("check")} 保存分类</button>
      <button type="button" class="btn btn-ghost" onclick="resetCatForm()">${editing ? "取消编辑" : "清空"}</button>
    </div>
  </form>`;
}
function syncCatColor(v) {
  const pick = $("#c-color-pick");
  if (pick && /^#[0-9a-fA-F]{6}$/.test(v)) pick.value = v;
}
function refreshCatViews() {
  const list = $("#cat-list");
  if (list) list.innerHTML = catListHtml();
  const editor = $("#cat-editor");
  if (editor) editor.innerHTML = catEditorHtml();
}

/* ---- 订单管理 ---- */

function orderTabHtml() {
  const { orders, orderQuery, orderStatus } = state.admin;
  const paid = orders.filter((o) => o.status === "paid");
  const pending = orders.filter((o) => o.status === "pending");
  const paidAmount = paid.reduce((s, o) => s + Number(o.price || 0), 0);
  const segs = [
    ["", "全部"],
    ["paid", "已支付"],
    ["pending", "待支付"],
    ["closed", "已关闭"],
  ];
  return `<section class="admin-panel">
    <div class="panel-head"><div><h3>订单记录</h3><p>共 ${orders.length} 笔 · 已支付 ${paid.length} 笔 · 待支付 ${pending.length} 笔 · 已支付金额 ¥${paidAmount.toFixed(
      2,
    )}</p></div></div>
    <div class="tpl-filters order-filters">
      <div class="inline-search">${ico("search")}<input id="order-q" type="search" placeholder="搜索订单号 / 邮箱 / 商品" value="${esc(
        orderQuery,
      )}" oninput="setOrderQuery(this.value)" autocomplete="off"></div>
      <div class="seg" id="order-seg">${segs
        .map(
          ([val, label]) =>
            `<button type="button" data-status="${val}" class="${orderStatus === val ? "on" : ""}" onclick="setOrderStatus('${val}')">${label}</button>`,
        )
        .join("")}</div>
    </div>
    <div id="order-list">${orderTableHtml()}</div>
  </section>`;
}
function orderTableHtml() {
  const a = state.admin;
  const q = a.orderQuery.trim().toLowerCase();
  const list = a.orders.filter((o) => {
    if (a.orderStatus && o.status !== a.orderStatus) return false;
    if (!q) return true;
    return `${o.id} ${o.email} ${o.name}`.toLowerCase().includes(q);
  });
  if (!list.length) return `<div class="tpl-empty">${ico("clock")}<p>没有符合条件的订单</p></div>`;
  return `<div class="table-wrap"><table>
    <thead><tr><th>订单号</th><th>用户</th><th>商品</th><th>金额</th><th>状态</th><th>时间</th></tr></thead>
    <tbody>${list
      .map(
        (o) => `<tr>
          <td class="mono">${esc(o.id)}</td>
          <td>${esc(o.email)}</td>
          <td>${esc(o.name)}</td>
          <td>¥${esc(o.price)}</td>
          <td>${statusBadge(o.status)}</td>
          <td class="muted">${esc(o.time)}</td>
        </tr>`,
      )
      .join("")}</tbody>
  </table></div>`;
}
function setOrderQuery(v) {
  if (!state.admin) return;
  state.admin.orderQuery = v;
  const box = $("#order-list");
  if (box) box.innerHTML = orderTableHtml();
}
function setOrderStatus(s) {
  if (!state.admin) return;
  state.admin.orderStatus = s;
  document.querySelectorAll("#order-seg button").forEach((b) => b.classList.toggle("on", b.dataset.status === s));
  const box = $("#order-list");
  if (box) box.innerHTML = orderTableHtml();
}

/* ---- 用户管理 ---- */

function usersTabHtml() {
  const a = state.admin;
  const s = a.userSummary || {};
  const total = s.total == null ? a.users.length : s.total;
  const filters = [
    ["", "全部"],
    ["forever", "永久会员"],
    ["paid", "已付费"],
    ["password", "已设密码"],
    ["nopassword", "未设密码"],
  ];
  return `<section class="admin-panel">
    <div class="panel-head"><div><h3>注册用户</h3><p>共 ${total} 位注册用户${total > a.users.length ? ` · 当前显示最近 ${a.users.length} 位` : ""} · 邮箱注册并验证后即可登录，支持密码与验证码两种方式</p></div></div>
    <div class="user-stats">
      <div class="user-stat"><span>注册用户</span><strong>${total}</strong></div>
      <div class="user-stat"><span>已设置密码</span><strong>${s.hasPassword || 0}</strong></div>
      <div class="user-stat"><span>永久会员</span><strong>${s.forever || 0}</strong></div>
      <div class="user-stat"><span>付费用户 / 累计付费</span><strong>${s.paidUsers || 0} <em>位 · ¥${Number(s.paidAmount || 0).toFixed(2)}</em></strong></div>
    </div>
    <div class="tpl-filters order-filters">
      <div class="inline-search">${ico("search")}<input id="user-q" type="search" placeholder="搜索邮箱或用户 ID" value="${esc(
        a.userQuery,
      )}" oninput="setUserQuery(this.value)" autocomplete="off"></div>
      <div class="seg" id="user-seg">${filters
        .map(
          ([val, label]) =>
            `<button type="button" data-filter="${val}" class="${a.userFilter === val ? "on" : ""}" onclick="setUserFilter('${val}')">${label}</button>`,
        )
        .join("")}</div>
    </div>
    <div id="user-list">${userTableHtml()}</div>
  </section>`;
}
function userTableHtml() {
  const a = state.admin;
  const q = a.userQuery.trim().toLowerCase();
  const list = a.users.filter((u) => {
    if (a.userFilter === "forever" && !u.forever) return false;
    if (a.userFilter === "paid" && !(u.paidOrders > 0)) return false;
    if (a.userFilter === "password" && !u.hasPassword) return false;
    if (a.userFilter === "nopassword" && u.hasPassword) return false;
    if (!q) return true;
    return `${u.email} ${u.id}`.toLowerCase().includes(q);
  });
  if (!list.length) {
    return `<div class="tpl-empty">${ico("user")}<p>${a.users.length ? "没有符合条件的用户" : "暂无注册用户"}</p></div>`;
  }
  return `<div class="table-wrap"><table class="user-table">
    <thead><tr><th>用户</th><th>注册时间</th><th>积分余额</th><th>会员</th><th>密码</th><th>解锁 / 收藏</th><th>有效登录</th><th>累计付费</th></tr></thead>
    <tbody>${list
      .map((u) => {
        const initial = (u.email || "?").slice(0, 1).toUpperCase();
        return `<tr>
          <td><div class="user-cell"><span class="user-ava">${esc(initial)}</span><div><strong>${esc(u.email)}${
            u.isAdmin ? ' <span class="tag tag-success">管理员</span>' : ""
          }</strong><small>ID #${u.id} · 最近更新 ${esc(u.updated || "—")}</small></div></div></td>
          <td class="muted">${esc(u.created || "—")}</td>
          <td class="user-points">${u.points}</td>
          <td>${u.forever ? '<span class="tag tag-dark">永久会员</span>' : '<span class="muted">普通用户</span>'}</td>
          <td>${u.hasPassword ? '<span class="status status-paid">已设置</span>' : '<span class="status status-pending">未设置</span>'}</td>
          <td>${u.unlocks} / ${u.favs}</td>
          <td class="muted">${u.sessions} 个会话</td>
          <td>${
            u.paidOrders > 0 ? `<strong>¥${Number(u.paidAmount).toFixed(2)}</strong><small class="muted"> · ${u.paidOrders} 笔</small>` : '<span class="muted">—</span>'
          }</td>
        </tr>`;
      })
      .join("")}</tbody>
  </table></div>`;
}
function setUserQuery(v) {
  if (!state.admin) return;
  state.admin.userQuery = v;
  const box = $("#user-list");
  if (box) box.innerHTML = userTableHtml();
}
function setUserFilter(f) {
  if (!state.admin) return;
  state.admin.userFilter = f;
  document.querySelectorAll("#user-seg button").forEach((b) => b.classList.toggle("on", b.dataset.filter === f));
  const box = $("#user-list");
  if (box) box.innerHTML = userTableHtml();
}
function resetTplForm() {
  if (!state.admin) return;
  const wasEditing = !!state.admin.editingTpl;
  state.admin.editingTpl = null;
  state.admin.tplDraft = null;
  state.admin.draftNote = "";
  if (!wasEditing) clearTplDraft();
  refreshTplList();
  renderTplEditor();
}
function editTpl(id) {
  if (!state.admin) return;
  const t = state.admin.templates.find((x) => x.id === id);
  if (!t) return;
  state.admin.editingTpl = id;
  state.admin.tplDraft = null;
  state.admin.draftNote = "";
  refreshTplList();
  renderTplEditor();
  const editor = $("#tpl-editor");
  if (editor && window.innerWidth <= 980) editor.scrollIntoView({ behavior: "smooth", block: "start" });
}
function cloneTpl() {
  const a = state.admin;
  if (!a || !a.editingTpl) return;
  const t = a.templates.find((x) => x.id === a.editingTpl);
  if (!t) return;
  a.editingTpl = null;
  a.tplDraft = {
    title: `${t.title || ""} · 副本`.slice(0, 100),
    cat: t.cat,
    tagsRaw: tagsOf(t).join(", "),
    ratio: t.ratio != null ? t.ratio : catRecommendedRatio(t.cat),
    points: t.points || 20,
    cover: t.cover || "",
    items: Array.isArray(t.items) && t.items.length ? t.items.map((x) => ({ ...x })) : [blankTplItem()],
  };
  a.draftNote = `已复制「${t.title}」的内容，修改后发布为新模板`;
  clearTplDraft();
  persistTplDraft(a.tplDraft);
  refreshTplList();
  renderTplEditor();
  const editor = $("#tpl-editor");
  if (editor && window.innerWidth <= 980) editor.scrollIntoView({ behavior: "smooth", block: "start" });
  toast("已复制为新模板", "ok");
}
async function saveTpl(e, continueNext) {
  if (e && e.preventDefault) e.preventDefault();
  const a = state.admin;
  if (!a) return false;
  if (a.coverUploading) {
    toast("封面正在上传，请稍候", "warn");
    return false;
  }
  const btn = $("#tpl-save-btn");
  const nextBtn = $("#tpl-save-next");
  const id = a.editingTpl;
  const pointsRaw = ($("#t-points") && $("#t-points").value.trim()) || "";
  const points = Number(pointsRaw);
  const items = readTplItems();
  const body = {
    title: $("#t-title").value.trim(),
    cat: $("#t-cat").value,
    ratio: $("#t-ratio") ? $("#t-ratio").value : "",
    tags: $("#t-tags").value.trim(),
    points,
    cover: $("#t-cover").value.trim(),
    items,
  };
  if (!body.title) return toast("请填写模板标题", "err"), false;
  if (!Number.isInteger(points) || points < 1 || points > 99999) return toast("积分价格需为 1–99999 的整数", "err"), false;
  if (!items.length) return toast("至少需要 1 条提示词", "err"), false;
  const badIdx = items.findIndex((it) => !String(it.promptZh || "").trim());
  if (badIdx >= 0) return toast(`第 ${badIdx + 1} 条缺少中文提示词`, "err"), false;
  if (btn) btn.disabled = true;
  if (nextBtn) nextBtn.disabled = true;
  let savedId = id;
  try {
    const res = id
      ? await api("/api/admin/templates/" + id, { method: "PUT", body })
      : await api("/api/admin/templates", { method: "POST", body });
    if (res && res.template) savedId = res.template.id;
    if (!id) clearTplDraft();
    if (!id && continueNext) {
      toast("模板已发布，可继续上传下一个", "ok");
      await admin();
      if (state.admin) {
        state.admin.tplDraft = {
          title: "",
          cat: body.cat,
          tagsRaw: "",
          ratio: body.ratio || catRecommendedRatio(body.cat),
          points: body.points || 20,
          cover: "",
          items: [blankTplItem()],
        };
        state.admin.draftNote = "上个模板已发布，分类与封面比例已保留，请填写下一个";
        renderTplEditor();
        const title = $("#t-title");
        if (title) title.focus({ preventScroll: true });
      }
      return false;
    }
    toast(id ? "模板已更新" : "模板已发布", "ok");
    await admin();
    if (state.admin && savedId && state.admin.templates.some((t) => t.id === savedId)) {
      state.admin.editingTpl = savedId;
      state.admin.tplDraft = null;
      state.admin.draftNote = "";
      refreshTplList();
      renderTplEditor();
    }
  } catch (err) {
    if (btn) btn.disabled = false;
    if (nextBtn) nextBtn.disabled = false;
    if (err.status === 401) return goLogin("#/admin"), false;
    toast(err.message, "err");
  }
  return false;
}
async function delTpl(id) {
  const t = state.admin && state.admin.templates.find((x) => x.id === id);
  if (!confirm(`确认删除模板「${t ? t.title : "#" + id}」？\n用户已解锁记录与收藏会一并删除，且无法恢复。`)) return;
  try {
    await api("/api/admin/templates/" + id, { method: "DELETE" });
    if (state.admin && state.admin.editingTpl === id) state.admin.editingTpl = null;
    toast("模板已删除", "ok");
    admin();
  } catch (err) {
    if (err.status === 401) return goLogin("#/admin");
    toast(err.message, "err");
  }
}
function resetCatForm() {
  if (!state.admin) return;
  state.admin.editingCat = null;
  refreshCatViews();
}
function editCat(id) {
  if (!state.admin) return;
  const c = state.admin.categories.find((x) => x.id === id);
  if (!c) return;
  state.admin.editingCat = id;
  refreshCatViews();
  const editor = $("#cat-editor");
  if (editor && window.innerWidth <= 980) editor.scrollIntoView({ behavior: "smooth", block: "start" });
}
async function saveCat(e) {
  e.preventDefault();
  const a = state.admin;
  if (!a) return false;
  const editing = a.editingCat;
  const body = {
    id: $("#c-id").value.trim(),
    name: $("#c-name").value.trim(),
    icon: $("#c-icon").value.trim(),
    color: $("#c-color").value.trim(),
    sortOrder: $("#c-sort").value === "" ? undefined : Number($("#c-sort").value),
  };
  if (!editing && !body.id) return toast("请填写分类标识", "err"), false;
  try {
    if (editing) await api("/api/admin/categories/" + encodeURIComponent(editing), { method: "PUT", body });
    else await api("/api/admin/categories", { method: "POST", body });
    toast("分类已保存", "ok");
    await admin();
  } catch (err) {
    if (err.status === 401) return goLogin("#/admin"), false;
    toast(err.message, "err");
  }
  return false;
}
async function delCat(id) {
  if (!confirm("确认删除该分类？")) return;
  try {
    await api("/api/admin/categories/" + encodeURIComponent(id), { method: "DELETE" });
    toast("分类已删除", "ok");
    admin();
  } catch (err) {
    if (err.status === 401) return goLogin("#/admin");
    toast(err.message, "err");
  }
}

/* ---------------- 协议与售后说明 ---------------- */

const LEGAL_PAGES = {
  terms: {
    title: "用户协议",
    eyebrow: "服务条款",
    intro: "欢迎使用 LunaSol 设计师 AI 工作台。请在使用前仔细阅读以下条款。",
    sections: [
      {
        h: "一、服务说明",
        ps: [
          "LunaSol（域名 lunasol.work，以下简称“本平台”）为设计师及创意工作者提供 AI 设计提示词模板的浏览、搜索、积分解锁、永久订阅与复制使用服务。",
          "本平台提供的是提示词文本、参数建议与使用技巧，不提供 AI 图像或视频生成服务；你需自行在适配的第三方 AI 工具中使用提示词。",
          "你通过邮箱验证码或邮箱密码登录、购买积分包或开通永久订阅、解锁任意模板，即表示已阅读并同意本协议全部内容。",
        ],
      },
      {
        h: "二、账号与登录",
        ps: [
          "本平台支持邮箱验证码登录与邮箱密码登录，未注册的邮箱通过验证后将自动创建账号。验证码 10 分钟内有效且仅可使用一次，请勿向他人泄露。",
          "设置或重置登录密码必须通过发送至邮箱的验证码验证邮箱归属；密码经加盐哈希后保存，本平台不保存明文密码。重置密码后，其他设备上的登录会话将自动失效。",
          "账号仅限你本人使用，不得出租、出借、转让或出售。因你保管不善导致验证码或密码泄露、账号被他人使用产生的损失，由你自行承担。",
          "你应确保登录邮箱真实有效，以便接收验证码、密码重置、订单与售后通知。",
        ],
      },
      {
        h: "三、积分与永久订阅",
        list: [
          "积分包：10 元 = 100 积分、30 元 = 350 积分、50 元 = 600 积分，到账后可用于解锁模板。",
          "每个模板按所含图片与提示词数量单独设置解锁所需积分（标价见模板详情页），解锁时按该模板标价扣除；单个模板（整组提示词）解锁后长期可见。",
          "永久订阅：299 元一次开通，解锁全站现有模板及后续新增模板，长期有效。",
          "积分仅限在本平台内使用，不可提现、不可转让、不可兑换现金。",
          "订单支付通过支付宝完成，支付结果以支付宝异步通知及本平台到账记录为准；未支付订单超过支付页面有效期后将无法继续支付，可重新下单。",
        ],
      },
      {
        h: "四、使用规范",
        ps: [
          "购买或解锁后，你获得模板内容的非独占、不可转让的永久使用许可，可用于本人或所在团队的设计工作及商业项目。",
          "未经本平台书面许可，不得实施以下行为：批量抓取、爬取模板内容；转售、出租、分享账号或提示词；在公开渠道完整发布、建立镜像站或资源站；其他侵害本平台或他人合法权益的行为。",
          "违反上述约定的，本平台有权视情节采取警告、限制功能、封禁账号等措施，已支付费用不予退还，并保留追究法律责任的权利。",
        ],
      },
      {
        h: "五、知识产权",
        ps: [
          "本平台的页面设计、图标、文案及提示词模板的汇编与表达受相关法律保护。站内模板示例图由本平台使用 AI 工具生成并经我们筛选整理，仅作为提示词效果参考，用于学习、交流与个人研究；其著作权归属与保护范围以适用法律及所用 AI 工具服务条款为准，本平台不对 AI 生成图的独创性或权利归属作任何保证。",
          "AI 生成图片或视频的权属与使用规则，以你使用的第三方 AI 工具服务条款为准，本平台不主张对你生成作品的著作权；如果你将与本平台模板、示例图或在先作品实质性相似的内容用于商业用途，相关合规与授权责任由你自行承担。",
          "模板提示词是供你理解方法、替换成自己的产品信息后再使用的设计思路，请勿直接照搬示例图中的品牌名、产品、人物肖像、知名 IP 或他人作品元素；由此产生的侵权或不正当竞争风险由使用者自行承担。",
        ],
      },
      {
        h: "六、免责声明",
        ps: [
          "替换器中的「AI 智能替换」为免费辅助功能，由第三方模型服务提供，受模型状态、网络与额度限制影响，可能暂时不可用、超时或结果不准确；此时可改用「一键替换」或直接编辑结果，本平台不对 AI 替换的可用性与准确性作出保证。",
          "AI 生成结果受工具版本、模型、随机种子等因素影响，本平台不保证提示词在任何工具或版本下均能达到特定效果。",
          "因第三方 AI 工具停服、改版、故障，或不可抗力、网络中断、基础云服务异常导致的服务中断或效果差异，本平台不承担赔偿责任，但会尽力维护模板的可用性。",
          "在法律允许的范围内，本平台就相关订单对你承担的赔偿责任以你实际支付的金额为上限。",
        ],
      },
      {
        h: "七、协议变更与终止",
        ps: [
          "本平台可能根据业务调整或法律法规变化更新本协议，更新后的协议将在本页面公布，自公布之日起生效。若你在更新后继续使用本平台，视为接受变更后的协议。",
        ],
      },
      {
        h: "八、法律适用与争议解决",
        ps: [
          "本协议的订立、履行与解释适用中华人民共和国法律。因本协议产生的争议，双方应先友好协商；协商不成的，任一方可向本平台运营方所在地有管辖权的人民法院提起诉讼。",
        ],
      },
      {
        h: "九、联系我们",
        ps: ['如对本协议有任何疑问，或需要账号、订单相关协助，请联系：<a href="mailto:solyoungwork@gmail.com">solyoungwork@gmail.com</a>。'],
      },
    ],
  },
  privacy: {
    title: "隐私政策",
    eyebrow: "个人信息保护",
    intro: "我们深知个人信息对你的重要性。本政策说明你在使用 LunaSol 时，我们如何收集、使用、存储和保护你的个人信息。",
    sections: [
      {
        h: "一、我们收集的信息",
        list: [
          "账号信息：邮箱地址，用于接收登录验证码、密码重置邮件、订单与售后通知。",
          "验证码与登录安全信息：验证码哈希值、发送与校验时间、请求 IP 地址，以及登录密码的加盐哈希值（不可逆，不保存明文密码），用于身份验证、密码校验、频率限制与防刷风控。",
          "使用与交易信息：积分余额、解锁记录、收藏记录、订单号、商品名称、金额、支付状态、支付时间及支付宝交易号。",
          "替换器产品档案：你在「替换器」中填写的产品名称、品牌、规格、核心卖点等产品信息。使用免费的规则替换时，未登录状态下这些信息仅保存在你本机浏览器、不会上传；登录后保存到你的账号用于跨设备同步。只有当你主动点击「AI 智能替换」时，所粘贴的提示词与当前产品信息才会发送给 Cloudflare Workers AI 模型服务，仅用于这次替换并返回结果。",
          "我们不会收集你的支付宝账号、银行卡号、支付密码等支付敏感信息，支付过程由支付宝按其隐私政策处理。",
          "本地存储：登录会话令牌保存在你浏览器的 localStorage 中，用于保持登录状态；我们不使用第三方广告 Cookie 或跨站追踪脚本。",
        ],
      },
      {
        h: "二、信息的使用目的",
        ps: [
          "提供账号登录、积分结算、模板解锁、收藏与订单查询等核心功能；进行验证码发送频率限制、异常登录与交易风控；处理售后、投诉与争议；在法律法规允许范围内改进产品体验。",
          "我们不会出售你的个人信息，也不会将其用于本政策未载明的其他用途。",
        ],
      },
      {
        h: "三、存储与保护",
        ps: [
          "你的数据存储于我们使用的云服务：Cloudflare D1（业务数据）与 KV（封面图存储），站点页面托管于 GitHub Pages，验证码邮件通过阿里云邮件推送发送。",
          "登录会话默认 30 天后失效；验证码 10 分钟后失效且仅可使用一次；服务端仅保存会话令牌的哈希值。",
          "我们采取 HTTPS 传输、令牌哈希存储、接口鉴权与频率限制等措施保护数据安全，但互联网环境不存在绝对安全，请妥善保管验证码与登录设备。",
        ],
      },
      {
        h: "四、信息共享与披露",
        ps: [
          "为完成支付、邮件送达与基础托管，我们会在必要范围内由支付宝、阿里云、Cloudflare、GitHub 等第三方按其隐私政策处理相关数据；除法律法规要求或为保护用户与公众安全外，我们不会向其他第三方提供你的个人信息。",
          "若发生合并、分立或资产转让，我们会要求承继方继续受本政策约束，否则将重新取得你的同意。",
        ],
      },
      {
        h: "五、你的权利",
        ps: [
          '你可以通过客服邮箱联系我们，查询、更正或删除你的账号信息，或申请注销账号。注销后我们将删除或匿名化处理你的个人信息，但法律法规另有规定或为处理争议所必需的除外。联系方式：<a href="mailto:solyoungwork@gmail.com">solyoungwork@gmail.com</a>。',
        ],
      },
      {
        h: "六、未成年人保护",
        ps: ["本服务面向设计从业者及成年用户。若你未满 18 周岁，请在监护人陪同与同意下阅读并使用本服务。"],
      },
      {
        h: "七、政策更新",
        ps: ["我们可能适时更新本政策，更新版本将在本页面发布，并在页面顶部标注更新时间。若你在更新后继续使用本服务，视为接受更新后的政策。"],
      },
    ],
  },
  refund: {
    title: "退款说明",
    eyebrow: "售后政策",
    intro: "LunaSol 提供虚拟数字内容，所有积分、模板解锁与永久订阅一经到账即不支持退款，请在购买前确认套餐与权益说明。",
    sections: [
      {
        h: "一、虚拟内容说明",
        ps: [
          "本平台提供的是虚拟数字内容（积分、模板解锁权限与永久订阅权限），通过邮箱账号交付，一经到账、解锁或开通即可使用。虚拟商品具有即时交付、可复制的特性，所有已完成交付的订单均不支持退款。",
        ],
      },
      {
        h: "二、不支持退款的情形",
        list: [
          "积分已到账、模板已解锁或永久订阅已开通后，因个人原因（如买错套餐、重复购买、不再需要、AI 生成效果不符合预期等）申请退款，均不支持退款。",
          "因违反《用户协议》被限制或封禁账号。",
        ],
      },
      {
        h: "三、异常订单核实处理",
        list: [
          "支付宝已扣款，但积分或永久会员未到账。",
          "同一订单出现重复扣款。",
          "因平台或支付故障导致已解锁模板无法正常查看，且我们无法在合理时间内修复。",
        ],
        ps: [
          "以上情形请及时联系我们核实，我们会优先补发对应权益；经核实确为重复扣款或未到账的，将退回异常款项。",
        ],
      },
      {
        h: "四、联系方式",
        ps: [
          '请使用登录邮箱发送邮件至 <a href="mailto:solyoungwork@gmail.com">solyoungwork@gmail.com</a>，注明订单号、支付时间、支付宝交易号并附支付凭证截图，我们会在核实后尽快处理。',
        ],
      },
      {
        h: "五、订单与支付说明",
        ps: [
          "支付页面有效期为 30 分钟，超时未支付的订单无法继续支付，不影响你重新下单；待支付订单不会扣款。",
          "如遇支付问题，请保留订单号并及时联系客服，我们会协助核查支付宝交易状态。",
        ],
      },
    ],
  },
};

/* ---------------- 关于我们 ---------------- */

function aboutPage() {
  setTitle("关于我们");
  state.routeSeq++;
  const values = [
    {
      no: "01",
      title: "只做电商，不做大而全",
      text: "只盯主图、详情页、海报、包装与产品精修，按淘宝、拼多多、小红书的常用尺寸、节日节点和中文卖点排版来做。不追全球创作者的所有风格——用户要的不是一张好看的图，是一张能直接上架卖货的图。",
    },
    {
      no: "02",
      title: "卖整组，不卖单条词",
      text: "每一套是一组图：每张配对应的中英文提示词、参数建议与使用技巧；品牌位、卖点占位、产品主体怎么替换，全部写清楚。别人卖「这段词可能好用」，我们卖「这一整套照着做就能出图」。",
    },
    {
      no: "03",
      title: "宁缺毋滥，亲自验证",
      text: "每套上架前，都由我们自己选品、跑图、复核，写明实测用的模型与版本、出图次数和失败边界。分类不追数量，只留真正测过、真的能用的——把「不用自己试错」做成承诺，而不是口号。",
    },
    {
      no: "04",
      title: "低门槛，买断不订阅",
      text: "单套只需几元，299 元永久解锁全站；不按月订阅，也不为生成次数焦虑。我们希望你付的是省下的时间和试错成本，而不是买一堆用不上的素材。决策越轻，你越敢开始。",
    },
  ];
  $("#app").innerHTML = `<article class="about-page">
  <div class="about-sheet">
    <header class="about-intro">
      <p class="about-eyebrow"><i></i><b>About LunaSol</b> 关于我们</p>
      <h1>不做提示词商店，<br><em>做已验证的整组模板。</em></h1>
      <div class="about-intro-body">
        <p class="about-lead">AI 越来越听得懂人话，丢一张参考图就能反推提示词，词本身正在贬值。LunaSol 只做一件更难的事：盯住中国电商的真实上架场景，把经过我们亲自跑图验证的整组视觉方案交给你——一组图、一图一词、品牌与卖点可替换，照着改就能出能卖货的图。</p>
        <dl class="about-meta">
          <div><dt>我们专注</dt><dd>中国电商设计</dd></div>
          <div><dt>覆盖场景</dt><dd>主图 · 详情页 · 海报 · 包装</dd></div>
          <div><dt>模板形态</dt><dd>整组实测 · 一图一词</dd></div>
          <div><dt>审核标准</dt><dd>亲自出图 · 宁缺毋滥</dd></div>
        </dl>
      </div>
    </header>

    <section class="about-section">
      <div class="about-sec-head">
        <span class="about-sec-no">01</span>
        <div><p class="about-sec-en">Our Belief</p><h2>我们的判断</h2></div>
      </div>
      <p class="about-statement">用户要的不是<em>好看的提示词</em>，<br>是<em>能上架卖货的图</em>。</p>
      <p class="about-sec-lead">市面上不缺提示词，缺的是「照着做真的能出图」的方案。模型会变、词会贬值，但电商对点击、转化和上架效率的要求不会变。所以我们只做四件事，也只用这四件事衡量每一套模板。</p>
      <div class="about-values">${values
        .map((v) => `<div class="about-value"><span class="no">${v.no}</span><h3>${v.title}</h3><p>${v.text}</p></div>`)
        .join("")}</div>
    </section>

    <section class="about-section">
      <div class="about-sec-head">
        <span class="about-sec-no">02</span>
        <div><p class="about-sec-en">Our Story</p><h2>我们的故事</h2></div>
      </div>
      <div class="about-story-body">
        <div class="about-prose">
          <p>LunaSol 从一个很具体的场景开始：身边太多做电商的人——店主、运营、刚入行的设计师——每天被主图、详情页、活动海报追着跑。他们不缺想法，也不缺工具，缺的是一套「拿来就能改、改完就能上架」的完整方案。</p>
          <p>Luna 做了近 5 年产品设计，习惯把「好看」拆成能复用的结构；Solyoung 做了近 5 年新媒体运营，知道用户为什么会停下来、为什么会下单。我们把各自的经验合在一起：先选场景，再自己跑图，换一个产品重新复测，最后把提示词、参数、使用技巧和踩过的坑一起写清楚。</p>
          <p>我们不再追求「什么都有」。LunaSol 只服务中国电商这一个场景，宁缺毋滥。名字里的 Luna 与 Sol 藏着我们两个人：夜里想清楚方向，白天把图做出来——这也是我们想交给你的东西：少一点试错，多一点确定。</p>
        </div>
        <aside class="about-story-aside">
          <div class="about-name">
            <div class="about-name-item"><strong>Luna <i>月</i></strong><span>灵感与方向 · 名字也藏着创始人 Luna</span></div>
            <div class="about-name-item"><strong>Sol <i>日</i></strong><span>行动与落地 · 太阳升起，把想法做成作品</span></div>
          </div>
          <p class="about-note">模型会越来越强，提示词会越来越便宜；但知道做什么图、为什么这样做、怎么稳定做出来，依然值钱。LunaSol 不卖玄学咒语，只交付跑通过、能复用的方法。</p>
        </aside>
      </div>
    </section>

    <section class="about-section">
      <div class="about-sec-head">
        <span class="about-sec-no">03</span>
        <div><p class="about-sec-en">Founders</p><h2>创始人</h2></div>
      </div>
      <div class="about-founders">
        <article class="about-founder">
          <div class="about-founder-head"><h3>Luna</h3><span>产品设计</span></div>
          <p class="about-founder-role">联合创始人 · 选品与验证</p>
          <p class="about-founder-bio">近 5 年产品设计经验，做过需求洞察、视觉表达与方案落地，习惯把每一个「好看」背后的原因想明白。在 LunaSol 负责选品审美、提示词结构与整组模板的跑图验证——把专业设计师的判断，拆成一套套能直接用的方案。</p>
          <blockquote class="about-founder-quote">好的提示词不是玄学。它只是把设计师脑海里那句「为什么要这样设计」，认真写了下来。</blockquote>
        </article>
        <article class="about-founder">
          <div class="about-founder-head"><h3>Solyoung</h3><span>新媒体运营</span></div>
          <p class="about-founder-role">联合创始人 · 内容与体验</p>
          <p class="about-founder-bio">近 5 年新媒体运营经验，长期和内容、用户、增长打交道，知道一张图为什么会让人停下来、点进去、下单。在 LunaSol 负责产品体验、内容表达与用户沟通——让每一套真正有用的模板，被需要的人看见、看懂、用起来。</p>
          <blockquote class="about-founder-quote">好内容不是硬推给用户的，而是刚好接住了他此刻想解决的问题。</blockquote>
        </article>
      </div>
    </section>

    <footer class="about-end">
      <div>
        <h2>先让每一套都跑通，<br>再让你直接出整套图。</h2>
        <p>现在的 LunaSol，先把已验证的整组模板做好：每一套都照着做出过图，换你的产品信息就能用。接下来，我们会把同一套标准接进生成流程——上传你的产品图，选一套模板，直接拿到整套能上架的图。在那天到来之前，我们先把今天能交付的每一步做扎实。</p>
        <a class="about-mail" href="mailto:solyoungwork@gmail.com">${ico("mail")} 有想法或建议：solyoungwork@gmail.com</a>
      </div>
      <div class="about-end-links">
        <a class="btn btn-primary" href="#/category/all">浏览整组模板 ${ico("arrow")}</a>
        <a class="btn btn-ghost" href="#/">返回首页</a>
      </div>
    </footer>
  </div>
</article>`;
}

function legalPage(key) {
  const doc = LEGAL_PAGES[key];
  if (!doc) return (location.hash = "#/");
  setTitle(doc.title);
  state.routeSeq++;
  $("#app").innerHTML = `<article class="doc-page">
    <a class="doc-back" href="#/">${ico("chev")} 返回首页</a>
    <header class="doc-head">
      <span class="eyebrow small"><span class="dot"></span>${esc(doc.eyebrow)}</span>
      <h1>${esc(doc.title)}</h1>
      <p class="doc-meta">${esc(doc.intro)}</p>
      <p class="doc-updated">最后更新与生效日期：2026 年 12 月 25 日</p>
    </header>
    <div class="doc-body">${doc.sections
      .map(
        (s) =>
          `<section class="doc-sec">${s.h ? `<h2>${esc(s.h)}</h2>` : ""}${(s.ps || [])
            .map((p) => `<p>${p}</p>`)
            .join("")}${s.list ? `<ul>${s.list.map((li) => `<li>${li}</li>`).join("")}</ul>` : ""}</section>`,
      )
      .join("")}</div>
  </article>`;
}

/* ================= 替换器：把产品信息一次存好，任何提示词一键替换 ================= */
const RP_KEY = "lunasol_products_v1";
const RP_ACTIVE_KEY = "lunasol_products_active";
// 产品档案字段（也是提示词占位符的识别目标）；「关键词替换」单独作为兜底规则，不参与占位识别
const RP_FORM_FIELDS = [
  { label: "品牌", ph: "如：山野记" },
  { label: "规格", ph: "如：500g × 4 盒" },
  { label: "核心卖点", ph: "如：六年根 / 礼盒装 / 可溯源" },
  { label: "包装材质", ph: "如：烫金礼盒 + 植绒内衬" },
  { label: "主色", ph: "如：珊瑚红" },
  { label: "目标人群", ph: "如：25–45 岁送礼人群" },
  { label: "场景", ph: "如：春节送礼 / 高端滋补" },
  { label: "价格", ph: "如：礼盒装 398 元" },
];
const RP_FIELD_LABELS = ["产品名", ...RP_FORM_FIELDS.map((f) => f.label)];
const RP_FIELD_ALIASES = {
  产品名: ["产品名", "产品名称", "产品词", "商品名称", "宝贝名称", "商品名", "品名", "单品", "产品", "商品", "主体", "product title", "product name", "productname", "product"],
  品牌: ["品牌名称", "品牌名", "品牌标识", "品牌", "牌子", "商标", "logo文字", "logo", "brand name", "brandname", "brand"],
  规格: ["规格型号", "规格参数", "包装规格", "规格", "容量", "净含量", "净重", "尺寸", "重量", "spec", "size", "volume"],
  核心卖点: ["核心卖点", "产品卖点", "卖点信息", "卖点文案", "主要卖点", "卖点词", "卖点提炼", "产品亮点", "核心亮点", "卖点", "亮点", "功效", "selling point", "sellingpoint", "highlight"],
  包装材质: ["包装材质", "包装工艺", "包装形式", "外箱材质", "包装", "材质", "工艺", "器型", "material", "package"],
  主色: ["主色调", "产品颜色", "品牌色", "主色", "配色", "色系", "颜色", "色调", "color", "colour"],
  目标人群: ["目标人群", "目标用户", "适用人群", "适合人群", "消费人群", "用户画像", "人群", "受众", "客群", "target audience", "audience"],
  场景: ["使用场景", "送礼场景", "消费场景", "营销节点", "场景", "节日", "节点", "occasion", "scene"],
  价格: ["券后价", "活动价", "到手价", "吊牌价", "零售价", "团购价", "价格带", "价格", "售价", "price"],
};

function rpEscRe(s) {
  return String(s).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
function rpS() {
  if (!state.replace) {
    state.replace = {
      products: [],
      activeId: "",
      prompt: "",
      source: "",
      tokens: null,
      fields: [],
      values: {},
      overrides: {},
      rules: [],
      result: null,
      ai: null,
      aiError: "",
      autoRun: false,
      cloud: "",
    };
  }
  return state.replace;
}
function rpNewId() {
  return "p_" + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}
function rpCleanProduct(p) {
  const fields = {};
  const src = p && p.fields && typeof p.fields === "object" && !Array.isArray(p.fields) ? p.fields : {};
  Object.keys(src).forEach((k) => {
    const key = String(k).trim();
    const val = String(src[k] == null ? "" : src[k]).trim();
    if (key && val) fields[key] = val;
  });
  return {
    id: String((p && p.id) || ""),
    name: String((p && p.name) || "").trim(),
    fields,
    createdAt: Number(p && p.createdAt) || 0,
    updatedAt: Number(p && p.updatedAt) || 0,
  };
}
function rpLoadLocal() {
  const r = rpS();
  let list = [];
  try {
    const raw = JSON.parse(localStorage.getItem(RP_KEY) || "[]");
    if (Array.isArray(raw)) list = raw.map(rpCleanProduct).filter((p) => p.id && p.name);
  } catch {
    list = [];
  }
  r.products = list;
  let saved = "";
  try {
    saved = localStorage.getItem(RP_ACTIVE_KEY) || "";
  } catch {
    saved = "";
  }
  if (!r.products.some((p) => p.id === r.activeId)) {
    r.activeId = r.products.some((p) => p.id === saved) ? saved : r.products[0] ? r.products[0].id : "";
  }
}
function rpStoreLocal() {
  const r = rpS();
  try {
    localStorage.setItem(RP_KEY, JSON.stringify(r.products));
    if (r.activeId) localStorage.setItem(RP_ACTIVE_KEY, r.activeId);
  } catch {
    /* 隐私模式等场景写入失败不影响当前会话使用 */
  }
}
// 本地与云端合并：同 id 取更新时间较新的那份，单边独有的保留
function rpMerge(localList, cloudList) {
  const map = new Map();
  (localList || []).forEach((p) => map.set(p.id, rpCleanProduct(p)));
  (cloudList || []).forEach((raw) => {
    const p = rpCleanProduct(raw);
    if (!p.id || !p.name) return;
    const cur = map.get(p.id);
    if (!cur || p.updatedAt > cur.updatedAt) map.set(p.id, p);
  });
  return Array.from(map.values());
}
function rpCurrentProduct() {
  const r = rpS();
  return r.products.find((p) => p.id === r.activeId) || r.products[0] || null;
}
function rpFieldVal(p, label) {
  if (!p) return "";
  if (label === "产品名") return p.name || "";
  return (p.fields && p.fields[label]) || "";
}
function rpValues() {
  const r = rpS();
  const p = rpCurrentProduct();
  const out = {};
  if (!p) return out;
  RP_FIELD_LABELS.forEach((f) => {
    out[f] = rpFieldVal(p, f);
  });
  Object.keys(p.fields || {}).forEach((k) => {
    if (k !== "关键词替换" && !(k in out)) out[k] = p.fields[k];
  });
  Object.assign(out, r.overrides || {});
  return out;
}
function rpCustomLabels(p) {
  if (!p || !p.fields) return [];
  return Object.keys(p.fields).filter((k) => k !== "关键词替换" && !RP_FIELD_LABELS.includes(k));
}
// 关键词替换规则：每行「原词=替换词」或「原词→替换词」
function rpKeyRules(fields) {
  const raw = (fields && fields["关键词替换"]) || "";
  return String(raw)
    .split(/\r?\n/)
    .map((s) => s.trim())
    .filter(Boolean)
    .map((line) => {
      const m = line.match(/^(.+?)\s*(?:=|=>|→|->)\s*(.*)$/);
      if (!m) return null;
      const from = m[1].trim();
      const to = m[2].trim();
      return from ? { from, to } : null;
    })
    .filter(Boolean);
}
function rpNormName(raw) {
  return String(raw || "")
    .trim()
    .replace(/[\s:：]+$/g, "")
    .replace(/\s+/g, "")
    .toLowerCase();
}
function rpMatchField(raw, customLabels) {
  const n = rpNormName(raw);
  if (!n) return "";
  for (const [label, names] of Object.entries(RP_FIELD_ALIASES)) {
    if (names.some((x) => rpNormName(x) === n)) return label;
  }
  for (const c of customLabels || []) {
    if (rpNormName(c) === n) return c;
  }
  return "";
}
// ===== 智能识别 v2 =====
// 提示词可以来自任何地方：既认 [产品名] / 【品牌】 这类占位符，也认「产品名 []」「品牌logo [LunaSol，…]」「规格：500g×4盒」这类真实写法
const RP_SLOT_RE = /^(?:\[\s{0,12}\]|【\s{0,12}】|[（(]\s{0,12}[)）]|\{\s{0,12}\}|_{2,}|—{2,}|(?:待填|待补充|请填写?|填写|XXX|xxx|XX|xx)(?=$|[\s，,。；;、)\]】）]))/;
const RP_VALUE_STOP_CHAR = /[，,、；;。\n\r]/;
const RP_VALUE_BAD = /(?:替换|改成|改为|换成|填写|填入|保留|上传|不要|示例|例如)/;
const RP_BRACKET_PAIRS = { "[": "]", "【": "】", "（": "）", "(": ")", "{": "}" };

function rpMatchSlot(text, pos) {
  const m = RP_SLOT_RE.exec(text.slice(pos, pos + 20));
  if (!m) return null;
  return { raw: m[0], start: pos, end: pos + m[0].length };
}
function rpAllLabels(customLabels) {
  const map = new Map();
  Object.entries(RP_FIELD_ALIASES).forEach(([label, names]) => {
    names.forEach((n) => map.set(String(n).toLowerCase(), label));
  });
  (customLabels || []).forEach((c) => {
    if (c) map.set(String(c).toLowerCase(), c);
  });
  return Array.from(map.entries())
    .map(([name, label]) => ({ name, label }))
    .sort((a, b) => b.name.length - a.name.length);
}
// 标签之后解析：空位（可连续多个）/ 括号里的具体值 / 冒号后的具体值
function rpParseAfterLabel(text, pos, label, customLabels) {
  let p = pos + (/^[ \t\u3000]*/.exec(text.slice(pos)) || [""])[0].length;
  let connector = false;
  const cm = /^(?:logo文字|logo|文字|名称|text)(?=[ \t\u3000:：为是\[\【（({_]|$)/i.exec(text.slice(p, p + 12));
  if (cm) {
    const after = p + cm[0].length;
    if (/^[ \t\u3000:：为是\[\【（({_]/.test(text.slice(after, after + 1))) {
      connector = true;
      p = after + (/^[ \t\u3000]*/.exec(text.slice(after, after + 16)) || [""])[0].length;
    }
  }
  let sep = false;
  const sm = /^(?::|：|为|是)[ \t\u3000]*/.exec(text.slice(p, p + 8));
  if (sm) {
    sep = true;
    p += sm[0].length;
  }
  // 1) 空位，允许同一标签后连续多个空位（如「卖点 [] [] []」）
  const first = rpMatchSlot(text, p);
  if (first) {
    const slots = [first];
    let q = first.end;
    for (let n = 0; n < 9; n++) {
      const gap = (/^[ \t\u3000、/，,]*/.exec(text.slice(q, q + 8)) || [""])[0].length;
      const nxt = rpMatchSlot(text, q + gap);
      if (!nxt) break;
      slots.push(nxt);
      q = nxt.end;
    }
    return {
      end: q,
      matches: slots.map((s, i) => ({
        start: s.start,
        end: s.end,
        mode: "slot",
        field: label,
        raw: s.raw,
        slotIndex: i,
        slotCount: slots.length,
      })),
    };
  }
  // 2) 括号里已有具体值，如「品牌logo [LunaSol，思源黑体小字左上角]」
  const open = text[p] || "";
  const close = RP_BRACKET_PAIRS[open];
  if (close) {
    const closeIdx = text.indexOf(close, p + 1);
    if (closeIdx > p && closeIdx - p <= 44) {
      const inner = text.slice(p + 1, closeIdx);
      if (inner.trim()) {
        // 括号里本身是 [产品名] 这类占位符时交给显式占位符逻辑
        if (rpMatchField(inner.trim(), customLabels)) return null;
        const stopIdx = inner.search(/[，,、；;/|｜]/);
        const rawVal = (stopIdx === -1 ? inner : inner.slice(0, stopIdx)).trim();
        if (rawVal && rawVal.length <= 30 && !RP_VALUE_BAD.test(rawVal)) {
          const lead = inner.indexOf(rawVal);
          const vs = p + 1 + lead;
          return {
            end: closeIdx + 1,
            matches: [{ start: vs, end: vs + rawVal.length, mode: "value", field: label, raw: rawVal }],
          };
        }
      }
    }
    return null;
  }
  // 3) 冒号后已有具体值，如「品牌：山野记」「规格：500g × 4 盒」
  if (!sep || connector) return null;
  let q = p;
  while (q < text.length && !RP_VALUE_STOP_CHAR.test(text[q])) q++;
  const chunk = text.slice(p, q);
  const rawVal = chunk.trim();
  if (!rawVal) {
    // 「产品名：」后面是空白/换行：当作待填位置，直接插入值
    if (q >= text.length || /[\n\r]/.test(text[q] || "")) {
      return {
        end: p,
        matches: [{ start: p, end: p, mode: "insert", field: label, raw: "", slotIndex: 0, slotCount: 1 }],
      };
    }
    return null;
  }
  if (rawVal.length > 34 || RP_VALUE_BAD.test(rawVal) || rpMatchField(rawVal, customLabels)) return null;
  const lead = chunk.length - chunk.trimStart().length;
  const vs = p + lead;
  return {
    end: q,
    matches: [{ start: vs, end: vs + rawVal.length, mode: "value", field: label, raw: rawVal }],
  };
}
function rpScanLabels(text, customLabels) {
  const labels = rpAllLabels(customLabels);
  const out = [];
  const maxLen = labels.length ? labels[0].name.length : 0;
  if (!maxLen) return out;
  let i = 0;
  while (i < text.length) {
    const low = text.slice(i, i + maxLen).toLowerCase();
    let hit = null;
    for (const L of labels) {
      if (!low.startsWith(L.name)) continue;
      const prev = i > 0 ? text[i - 1] : "";
      const next = text[i + L.name.length] || "";
      // 英文/数字别名要求整词匹配，避免 brand 命中 branding
      if (/[\u0000-\u007f]/.test(L.name[0]) && /[a-z0-9]/i.test(prev)) continue;
      if (/[\u0000-\u007f]$/.test(L.name) && /[a-z0-9]/i.test(next)) continue;
      const parsed = rpParseAfterLabel(text, i + L.name.length, L.label, customLabels);
      if (parsed) {
        hit = parsed;
        break;
      }
    }
    if (hit) {
      out.push(...hit.matches);
      i = Math.max(hit.end, i + 1);
    } else {
      i++;
    }
  }
  return out;
}
// 扫描提示词中的替换点：
// 1) 显式占位符：[产品名] / 【品牌】 / {规格} / {{brand}} / [产品名：xxx]
// 2) 标签驱动的自动检索：标签 + 空位（含「卖点 [] [] []」多空位）、标签 + 已有具体值
function rpScan(text, customLabels) {
  const items = [];
  const re = /\[\s*([^\[\]\n]{0,30}?)\s*\]|【\s*([^【】\n]{0,30}?)\s*】|\{\{\s*([^{}\n]{0,30}?)\s*\}\}|\{\s*([^{}\n]{0,30}?)\s*\}/g;
  let m;
  while ((m = re.exec(text))) {
    const inner = String(m[1] != null ? m[1] : m[2] != null ? m[2] : m[3] != null ? m[3] : m[4] || "").trim();
    if (!inner) continue;
    let label = rpMatchField(inner, customLabels);
    if (!label) {
      const pre = inner.split(/[:：]/)[0].trim();
      if (pre && pre !== inner) label = rpMatchField(pre, customLabels);
    }
    if (!label) continue;
    items.push({
      start: m.index,
      end: m.index + m[0].length,
      mode: "slot",
      field: label,
      raw: m[0],
      slotIndex: 0,
      slotCount: 1,
    });
  }
  rpScanLabels(text, customLabels).forEach((x) => items.push(x));
  // 去重叠：先到先得，起点相同时取更长的那段
  items.sort((a, b) => a.start - b.start || b.end - a.end || (b.mode === "slot") - (a.mode === "slot"));
  const kept = [];
  let cursor = -1;
  for (const it of items) {
    if (it.start < cursor) continue;
    if (it.end === it.start && it.start === cursor) continue;
    kept.push(it);
    cursor = Math.max(cursor, it.end);
  }
  const tokens = [];
  const fields = [];
  let last = 0;
  for (const it of kept) {
    if (it.start > last) tokens.push({ t: "text", v: text.slice(last, it.start) });
    tokens.push({
      t: "ph",
      field: it.field,
      raw: it.raw,
      mode: it.mode,
      slotIndex: it.slotIndex || 0,
      slotCount: it.slotCount || 1,
    });
    if (!fields.includes(it.field)) fields.push(it.field);
    last = Math.max(last, it.end);
  }
  if (last < text.length) tokens.push({ t: "text", v: text.slice(last) });
  return { tokens, fields };
}
// 对普通文本应用关键词替换；已替换出的片段不再被后续规则二次匹配
function rpKeyReplace(text, rules) {
  let segs = [{ text, hit: false }];
  for (const rule of rules) {
    if (!rule.from) continue;
    const re = new RegExp(rpEscRe(rule.from), "gi");
    const next = [];
    for (const seg of segs) {
      if (seg.hit) {
        next.push(seg);
        continue;
      }
      let last = 0;
      let m;
      re.lastIndex = 0;
      while ((m = re.exec(seg.text))) {
        if (m.index > last) next.push({ text: seg.text.slice(last, m.index), hit: false });
        next.push({ text: rule.to, hit: true });
        last = m.index + m[0].length;
        if (m[0].length === 0) re.lastIndex++;
      }
      if (last < seg.text.length) next.push({ text: seg.text.slice(last), hit: false });
    }
    segs = next;
  }
  return segs;
}
// 应用替换：有值的占位符换成产品信息，没值的保留原占位符并记入缺失列表
// 多空位共用一个字段时（如「卖点 [] [] []」），按 、，/ ; 等把字段值拆开依次填入；只有一项则重复填入
function rpSplitVal(val) {
  return String(val || "")
    .split(/[、,，;；/|｜·\n]+/)
    .map((x) => x.trim())
    .filter(Boolean);
}
// 应用替换：空位/占位符换成产品信息；「标签+已有值」只替换值本身；没值的保留原样并记入缺失列表
function rpApply(tokens, values, rules) {
  const segs = [];
  const missing = [];
  const used = [];
  const miss = (f) => {
    if (!missing.includes(f)) missing.push(f);
  };
  for (const tok of tokens) {
    if (tok.t === "text") {
      rpKeyReplace(tok.v, rules || []).forEach((s) => {
        if (s.text) segs.push(s);
      });
      continue;
    }
    const field = tok.field;
    const val = String((values && values[field]) || "").trim();
    if (tok.mode === "value") {
      if (!val) {
        segs.push({ text: tok.raw, hit: false });
        miss(field);
      } else if (val === tok.raw) {
        segs.push({ text: tok.raw, hit: false });
      } else {
        segs.push({ text: val, hit: true });
        if (!used.includes(field)) used.push(field);
      }
      continue;
    }
    if (!val) {
      segs.push({ text: tok.raw, hit: false });
      miss(field);
      continue;
    }
    let out = val;
    if ((tok.slotCount || 1) > 1) {
      const parts = rpSplitVal(val);
      if (parts.length) out = parts[Math.min(tok.slotIndex || 0, parts.length - 1)];
    }
    segs.push({ text: out, hit: true });
    if (!used.includes(field)) used.push(field);
  }
  return { segs, missing, used };
}
function rpSegHtml(segs) {
  return (segs || []).map((s) => (s.hit ? `<mark class="rp-mark">${esc(s.text)}</mark>` : esc(s.text))).join("");
}
function rpPlain(segs) {
  return (segs || []).map((s) => s.text).join("");
}
function rpProductListHtml() {
  const r = rpS();
  if (!r.products.length) {
    return `<div class="rp-no-product"><p>还没有产品档案</p><button type="button" class="btn btn-ghost btn-sm" onclick="rpEditProduct()">${ico("plus")} 新建第一个产品</button></div>`;
  }
  const cur = rpCurrentProduct();
  return r.products
    .map((p) => {
      const filled = RP_FIELD_LABELS.filter((k) => rpFieldVal(p, k)).length;
      const sub = rpFieldVal(p, "规格") || rpFieldVal(p, "核心卖点");
      const on = cur && cur.id === p.id;
      return `<div class="rp-product ${on ? "on" : ""}" role="button" tabindex="0" onclick="rpPick('${esc(p.id)}')" onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();rpPick('${esc(p.id)}')}">
        <div class="rp-product-main"><strong>${esc(p.name)}</strong><small>${filled} 项信息${sub ? " · " + esc(sub) : ""}</small></div>
        <div class="rp-product-acts">
          <button type="button" class="rp-mini" aria-label="编辑产品" onclick="event.stopPropagation();rpEditProduct('${esc(p.id)}')">${ico("edit")}</button>
          <button type="button" class="rp-mini" aria-label="删除产品" onclick="event.stopPropagation();rpDeleteProduct('${esc(p.id)}')">${ico("trash")}</button>
        </div>
      </div>`;
    })
    .join("");
}
function rpCloudHtml() {
  const r = rpS();
  const u = state.user;
  if (!u) {
    return `<div class="rp-cloud-tip">${ico("cloud")}<span>产品保存在本机浏览器。<a href="${esc(loginHref("#/replace"))}">登录</a>后可保存到云端，换设备也能看到。</span></div>`;
  }
  if (r.cloud === "syncing") return `<div class="rp-cloud-tip">${ico("cloud")}<span>正在同步云端…</span></div>`;
  if (r.cloud === "err") {
    return `<div class="rp-cloud-tip is-err">${ico("alert")}<span>云端同步失败，已保存在本机 <button type="button" class="rp-linkbtn" onclick="rpCloudSync()">重试</button></span></div>`;
  }
  return `<div class="rp-cloud-tip is-ok">${ico("check")}<span>已同步到账号 ${esc(u.email)}，换设备登录即可看到</span></div>`;
}
function rpRender() {
  const root = $("#app");
  if (!root) return;
  const r = rpS();
  const p = rpCurrentProduct();
  setTitle("提示词替换器");
  root.innerHTML = `<section class="rp-page">
    <div class="page-head rp-head">
      <div>
        <span class="eyebrow small"><span class="dot"></span>${ico("sparkle")} 免费工具 · 无需登录</span>
        <h1>提示词替换器</h1>
        <p>把你的产品信息存一次，任何来源的提示词粘贴进来，自动找出产品信息换成你的，或交给 AI 智能识别。</p>
      </div>
    </div>
    <div class="rp-layout">
      <aside class="rp-side">
        <div class="rp-side-head">
          <h2>我的产品</h2>
          <button type="button" class="btn btn-ghost btn-sm" onclick="rpEditProduct()">${ico("plus")} 新建</button>
        </div>
        <div class="rp-products" id="rp-products">${rpProductListHtml()}</div>
        <div class="rp-cloud" id="rp-cloud">${rpCloudHtml()}</div>
      </aside>
      <div class="rp-main">
        <div class="rp-card">
          <div class="rp-card-head">
            <h2><span class="rp-step">1</span>粘贴提示词</h2>
            <span class="rp-head-hint">中文 / 英文都行</span>
          </div>
          <textarea id="rp-prompt" class="rp-textarea" aria-label="粘贴提示词" placeholder="把任何来源的提示词整段粘贴到这里，有没有占位符都行，例如：&#10;生成一套国风电商主图：产品名 []，品牌logo [旧品牌，小字左上角]，规格：500g……" oninput="rpOnPromptInput(this)">${esc(r.prompt || "")}</textarea>
          <div class="rp-input-foot">
            <span class="rp-source-line"><span class="rp-source">${r.source ? esc(r.source) : p ? `当前使用产品：${esc(p.name)}` : "先在左侧新建一个产品"}</span><button type="button" class="rp-linkbtn" onclick="rpClear()">清空</button></span>
            <div class="rp-input-acts">
              <button type="button" class="btn btn-ghost" onclick="rpRunAi()">${ico("sparkle")} AI 智能替换</button>
              <button type="button" class="btn btn-primary" onclick="rpRun()">一键替换</button>
            </div>
          </div>
        </div>
        <div class="rp-card" id="rp-result">${rpResultHtml()}</div>
      </div>
    </div>
  </section>`;
}
function rpPaintProducts() {
  const box = $("#rp-products");
  if (box) box.innerHTML = rpProductListHtml();
  const src = document.querySelector(".rp-source");
  const r = rpS();
  const p = rpCurrentProduct();
  if (src) src.textContent = r.source ? r.source : p ? `当前使用产品：${p.name}` : "先在左侧新建一个产品";
}
function rpPaintCloud() {
  const box = $("#rp-cloud");
  if (box) box.innerHTML = rpCloudHtml();
}

function rpMissingHtml() {
  const r = rpS();
  const miss = (r.result && r.result.missing) || [];
  if (!miss.length) return "";
  return `<p class="rp-missing-tip">${ico("alert")} <span>还有 ${miss.length} 个字段待填写：${miss.map(esc).join("、")}。可以直接在上方补填，未补的保留原占位符。</span></p>`;
}
function rpAiSegs(text, changes) {
  let segs = [{ text: String(text || ""), hit: false }];
  const tos = Array.from(
    new Set(
      (changes || [])
        .map((c) => String((c && c.to) || "").trim())
        .filter((x) => x.length >= 1 && x.length <= 60),
    ),
  ).sort((a, b) => b.length - a.length);
  for (const to of tos) {
    const re = new RegExp(rpEscRe(to), "g");
    const next = [];
    for (const seg of segs) {
      if (seg.hit) {
        next.push(seg);
        continue;
      }
      let last = 0;
      let m;
      while ((m = re.exec(seg.text))) {
        if (m.index > last) next.push({ text: seg.text.slice(last, m.index), hit: false });
        next.push({ text: to, hit: true });
        last = m.index + to.length;
        if (!to.length) re.lastIndex++;
      }
      if (last < seg.text.length) next.push({ text: seg.text.slice(last), hit: false });
    }
    segs = next;
  }
  return segs.filter((x) => x.text);
}
function rpAiHtml() {
  const r = rpS();
  const ai = r.ai;
  if (!ai) return "";
  if (ai.status === "loading") {
    return `<div class="rp-ai rp-ai-loading">
      <div class="rp-ai-head"><h3>${ico("sparkle")} AI 智能替换</h3><span class="rp-ai-tag">正在通读提示词…</span></div>
      <p class="rp-ai-status">正在找出提示词里产品信息该换的位置，通常几秒钟就好。</p>
    </div>`;
  }
  const changes = ai.changes || [];
  const chips = changes.length
    ? `<div class="rp-ai-changes">${changes
        .map(
          (c) =>
            `<span class="rp-ai-chip"><b>${esc(c.field || "信息")}</b>${
              c.from ? `<s>${esc(c.from)}</s>` : ""
            }<i>→</i>${esc(c.to || "")}</span>`,
        )
        .join("")}</div>`
    : ai.source === "fallback"
      ? ""
      : `<p class="rp-note">${ico("info")}<span>AI 看完了这段提示词，没有找到需要替换的产品信息（可能它本身就是一段通用风格描述，或产品档案里还没有对应内容）。</span></p>`;
  return `<div class="rp-ai">
    <div class="rp-ai-head">
      <h3>${ico("sparkle")} ${ai.source === "fallback" ? "已按规则完成替换" : "AI 智能替换结果"}</h3>
      <button type="button" class="btn btn-ghost btn-sm" onclick="rpCopyAi()">${ico("copy")} 复制结果</button>
    </div>
    ${ai.source === "fallback" ? `<p class="rp-note">${ico("info")}<span>AI 暂时没连上，已自动改用规则替换，结果可以直接编辑后使用。</span></p>` : ""}
    ${chips}
    <div class="rp-output rp-editable" id="rp-ai-output" contenteditable="true" spellcheck="false" data-placeholder="在此直接修改替换结果" oninput="rpOnAiEdit(this)" onblur="rpOnAiEdit(this)">${rpSegHtml(rpAiSegs(ai.text, changes))}</div>
    <p class="rp-note rp-note-soft">${ico("info")}<span>橙色为已替换内容，上方结果可直接点击修改；AI 只替换产品相关的信息，其余画面描述、风格与排除项保持原文，生成前建议再核对一遍。</span></p>
  </div>`;
}
function rpOnAiEdit(el) {
  const r = rpS();
  if (!r.ai) return;
  r.ai.text = String(el.innerText || "").replace(/\u00a0/g, " ");
  if (r.ai.status !== "done") r.ai.status = "done";
}
function rpResultHtml() {
  const r = rpS();
  if (!r.result) {
    return `<div class="rp-card-head"><h2><span class="rp-step">2</span>替换结果</h2></div>
      <div class="rp-placeholder">${ico("sparkle")}<p>粘贴提示词后点击「一键替换」或「AI 智能替换」，这里会显示替换好的提示词，改动的部分会高亮显示，也可以直接编辑。</p></div>`;
  }
  if (r.ai && (r.ai.status === "loading" || r.ai.status === "done")) {
    return `<div class="rp-card-head"><h2><span class="rp-step">2</span>替换结果</h2>${
      r.ai.status === "done" ? `<button type="button" class="btn btn-ghost btn-sm" onclick="rpCopyAi()">${ico("copy")} 复制结果</button>` : ""
    }</div>${rpAiHtml()}`;
  }
  const fieldInputs = r.fields
    .map((f) => {
      const v = r.values[f] || "";
      return `<label class="rp-fitem ${v ? "is-ok" : "is-miss"}"><span>${esc(f)}</span><input data-rp-field="${esc(f)}" value="${esc(v)}" placeholder="待填" oninput="rpOverride(this.dataset.rpField, this.value)"></label>`;
    })
    .join("");
  const noHit = !r.result.segs.some((s) => s.hit);
  return `<div class="rp-card-head">
      <h2><span class="rp-step">2</span>替换结果</h2>
      <div class="rp-head-acts">
        <button type="button" class="btn btn-ghost btn-sm" onclick="rpToggleEdit()">${ico("edit")} ${r.editing ? "完成编辑" : "编辑结果"}</button>
        <button type="button" class="btn btn-ghost btn-sm" onclick="rpCopy()">${ico("copy")} 复制结果</button>
      </div>
    </div>
    ${
      r.fields.length
        ? `<div class="rp-fields"><p class="rp-fields-title">识别到 ${r.fields.length} 个字段，可在这里微调本次替换值（不会改动产品档案）</p><div class="rp-fitems">${fieldInputs}</div></div>`
        : ""
    }
    ${
      noHit
        ? `<p class="rp-note">${ico("info")}<span>没在这条提示词里识别到产品信息——它既没有 <code>[产品名]</code> 这类占位符，也没写「产品名 []」「品牌：XX」「规格：XX」这类标注。可以直接点上方 <b>AI 智能替换</b>，或在产品档案里设置「关键词替换」。</span></p>`
        : ""
    }
    <div class="rp-missing" id="rp-missing">${rpMissingHtml()}</div>
    ${
      r.editing
        ? `<textarea id="rp-edit" class="rp-textarea rp-edit-area" aria-label="编辑替换结果" oninput="rpOnEditResult(this)">${esc(rpPlain(r.result.segs))}</textarea>
           <p class="rp-note rp-note-soft">${ico("info")}<span>正在直接编辑结果；点「完成编辑」回到高亮视图，或直接复制/继续修改。</span></p>`
        : `<div class="rp-output rp-editable" id="rp-output" contenteditable="true" spellcheck="false" data-placeholder="在此直接修改替换结果" oninput="rpOnOutputEdit(this)">${rpSegHtml(r.result.segs)}</div>
           <p class="rp-note rp-note-soft">${ico("info")}<span>橙色为已替换内容，结果可以直接点击修改；未填写的字段保留原占位符，不会悄悄删掉信息。生成前记得全部补齐。</span></p>`
    }
    ${r.aiError ? `<p class="rp-note rp-ai-err">${ico("alert")}<span>${esc(r.aiError)}</span></p>` : ""}`;
}
function rpPaintResult() {
  const box = $("#rp-result");
  if (box) box.innerHTML = rpResultHtml();
}
function rpPaintOutput() {
  const r = rpS();
  if (!r.result) return;
  const edit = $("#rp-edit");
  if (edit && r.editing) edit.value = rpPlain(r.result.segs);
  const out = $("#rp-output");
  if (out && !r.editing) out.innerHTML = rpSegHtml(r.result.segs);
  const miss = $("#rp-missing");
  if (miss) miss.innerHTML = rpMissingHtml();
  document.querySelectorAll("#rp-result .rp-fitem").forEach((el) => {
    const inp = el.querySelector("input");
    if (!inp) return;
    const ok = !!String(inp.value || "").trim();
    el.classList.toggle("is-ok", ok);
    el.classList.toggle("is-miss", !ok);
  });
}
function rpOnPromptInput(el) {
  rpS().prompt = el.value;
}
function rpRun(silent = false) {
  const r = rpS();
  const ta = $("#rp-prompt");
  if (ta) r.prompt = ta.value;
  const text = String(r.prompt || "");
  if (!text.trim()) {
    if (!silent) toast("请先粘贴提示词", "warn");
    return;
  }
  const p = rpCurrentProduct();
  if (!p) {
    if (!silent) toast("先新建一个产品，填好产品信息", "warn");
    return;
  }
  r.autoRun = true;
  r.overrides = {};
  r.ai = null;
  r.aiError = "";
  r.editing = false;
  const scanned = rpScan(text, rpCustomLabels(p));
  r.tokens = scanned.tokens;
  r.fields = scanned.fields;
  r.rules = rpKeyRules(p.fields);
  r.values = rpValues();
  r.result = rpApply(r.tokens, r.values, r.rules);
  rpPaintResult();
}
function rpOverride(field, value) {
  const r = rpS();
  if (!r.result) return;
  r.overrides[field] = value;
  r.values[field] = value;
  r.result = rpApply(r.tokens, r.values, r.rules);
  rpPaintOutput();
}
function rpOnOutputEdit(el) {
  const r = rpS();
  if (!r.result) return;
  r.result.segs = [{ text: String(el.innerText || "").replace(/\u00a0/g, " "), hit: false }];
}
function rpOnEditResult(el) {
  const r = rpS();
  if (!r.result) return;
  r.result.segs = [{ text: el.value, hit: false }];
}
function rpToggleEdit() {
  const r = rpS();
  if (!r.result) return;
  const out = $("#rp-output");
  const edit = $("#rp-edit");
  if (out && r.editing === false) r.result.segs = [{ text: String(out.innerText || "").replace(/\u00a0/g, " "), hit: false }];
  if (edit && r.editing) r.result.segs = [{ text: edit.value, hit: false }];
  r.editing = !r.editing;
  rpPaintResult();
  if (r.editing) {
    const ta = $("#rp-edit");
    if (ta) { ta.focus(); ta.setSelectionRange(ta.value.length, ta.value.length); }
  }
}
function copyTextFallback(text, done) {
  try {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.setAttribute("readonly", "");
    ta.style.position = "fixed";
    ta.style.top = "-1000px";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    ta.setSelectionRange(0, text.length);
    const ok = document.execCommand("copy");
    ta.remove();
    done();
    return ok;
  } catch {
    /* 忽略，提示手动复制 */
  }
  toast("复制失败，请手动选择复制", "err");
  return false;
}
function copyToClipboard(text, done) {
  if (navigator.clipboard && navigator.clipboard.writeText) {
    return navigator.clipboard.writeText(text).then(done, () => copyTextFallback(text, done));
  }
  return copyTextFallback(text, done);
}
function rpCopy() {
  const r = rpS();
  if (!r.result) return toast("还没有可复制的结果", "warn");
  const edit = $("#rp-edit");
  const out = $("#rp-output");
  const text = r.editing && edit ? edit.value : out ? String(out.innerText || "") : rpPlain(r.result.segs);
  copyToClipboard(text, () => toast("已复制替换后的提示词", "ok"));
}
async function rpRunAi() {
  const r = rpS();
  const ta = $("#rp-prompt");
  if (ta) r.prompt = ta.value;
  const text = String(r.prompt || "");
  if (!text.trim()) return toast("请先粘贴提示词", "warn");
  if (r.ai && r.ai.status === "loading") return;
  const p = rpCurrentProduct();
  if (!p) return toast("先新建一个产品，填好产品信息", "warn");
  if (text.length > 6000) return toast("提示词超过 6000 字，请分段再替换", "warn");
  if (!r.result) {
    rpRun(true);
    if (!r.result) return;
  }
  const values = rpValues();
  const fields = {};
  RP_FIELD_LABELS.forEach((f) => {
    if (values[f]) fields[f] = values[f];
  });
  rpCustomLabels(p).forEach((c) => {
    if (values[c]) fields[c] = values[c];
  });
  r.ai = { status: "loading" };
  rpPaintResult();
  try {
    const res = await api("/api/replacer/ai", { method: "POST", body: { prompt: text, product: { name: p.name, fields } } });
    const out = String((res && res.prompt) || "");
    if (!out.trim()) throw new Error("AI 没有返回内容");
    r.ai = {
      status: "done",
      text: out,
      changes: Array.isArray(res.changes) ? res.changes.slice(0, 20) : [],
      source: res.source === "fallback" ? "fallback" : "ai",
    };
    r.aiError = "";
    toast(r.ai.source === "fallback" ? "AI 暂时繁忙，已用规则完成替换，请核对结果" : "AI 替换好了，请核对结果", "ok");
  } catch (e) {
    r.ai = null;
    r.aiError = "AI 智能替换这次没有成功（" + ((e && e.message) || "网络异常") + "）。上面的一键替换结果仍然可以直接编辑使用，稍后也可以再点「AI 智能替换」重试。";
  }
  rpPaintResult();
}
function rpCopyAi() {
  const r = rpS();
  if (!r.ai || r.ai.status !== "done" || !r.ai.text) return toast("还没有可复制的结果", "warn");
  copyToClipboard(r.ai.text, () => toast("已复制 AI 替换后的提示词", "ok"));
}
function rpClear() {
  const r = rpS();
  r.prompt = "";
  r.source = "";
  r.result = null;
  r.tokens = null;
  r.fields = [];
  r.values = {};
  r.overrides = {};
  r.rules = [];
  r.ai = null;
  r.aiError = "";
  r.autoRun = false;
  rpRender();
}
function rpPick(id) {
  const r = rpS();
  if (r.activeId === id || !r.products.some((p) => p.id === id)) return;
  r.activeId = id;
  r.overrides = {};
  r.ai = null;
  rpStoreLocal();
  rpRender();
  if (r.autoRun && r.prompt) rpRun(true);
}
function rpCommit(rerun = true) {
  const r = rpS();
  rpStoreLocal();
  rpRender();
  if (rerun && r.autoRun && r.prompt) rpRun(true);
  rpSyncCloud();
}
function rpEditProduct(id) {
  const r = rpS();
  const editing = id ? r.products.find((p) => p.id === id) : null;
  const f = (editing && editing.fields) || {};
  const formHtml = RP_FORM_FIELDS.map(
    (fi) =>
      `<label class="field"><span>${esc(fi.label)}</span><input data-rpf="${esc(fi.label)}" maxlength="500" value="${esc(f[fi.label] || "")}" placeholder="${esc(fi.ph)}"></label>`,
  ).join("");
  const old = $("#rp-modal");
  if (old) old.remove();
  document.body.insertAdjacentHTML(
    "beforeend",
    `<div class="rp-modal" id="rp-modal" role="presentation" onclick="if(event.target===this)rpCloseModal()">
      <div class="rp-modal-card" role="dialog" aria-modal="true" aria-label="${editing ? "编辑产品" : "新建产品"}">
        <div class="rp-modal-head">
          <h3>${editing ? "编辑产品" : "新建产品"}</h3>
          <button type="button" class="rp-mini" aria-label="关闭" onclick="rpCloseModal()">${ico("close")}</button>
        </div>
        <div class="rp-modal-body">
          <div class="form-grid rp-form">
            <label class="field span-2"><span>产品名 <em>*</em></span><input id="rpf-name" maxlength="60" value="${esc(editing ? editing.name : "")}" placeholder="如：长白山人参礼盒"></label>
            ${formHtml}
            <label class="field span-2"><span>关键词替换 <small class="field-hint">可选 · 每行一条：原词=替换词</small></span><textarea data-rpf="关键词替换" rows="3" placeholder="人参=西洋参&#10;长白山=云南">${esc(f["关键词替换"] || "")}</textarea></label>
          </div>
          <p class="rp-form-hint">产品名、品牌、规格等字段用于替换提示词里的 <code>[产品名]</code>、<code>[品牌]</code>、<code>[规格]</code>；关键词替换用于提示词里写死了别的产品词时的兜底。</p>
        </div>
        <div class="rp-modal-foot">
          ${editing ? `<button type="button" class="btn btn-ghost rp-del" onclick="rpDeleteProduct('${esc(editing.id)}', true)">删除</button>` : ""}
          <span class="rp-modal-gap"></span>
          <button type="button" class="btn btn-ghost" onclick="rpCloseModal()">取消</button>
          <button type="button" class="btn btn-primary" onclick="rpSaveProduct('${editing ? esc(editing.id) : ""}')">保存</button>
        </div>
      </div>
    </div>`,
  );
  const inp = $("#rpf-name");
  if (inp) inp.focus();
}
function rpCloseModal() {
  const el = $("#rp-modal");
  if (el) el.remove();
}
function rpSaveProduct(id) {
  const r = rpS();
  const nameEl = $("#rpf-name");
  const name = ((nameEl && nameEl.value) || "").trim();
  if (!name) return toast("请填写产品名", "err");
  const fields = {};
  document.querySelectorAll("#rp-modal [data-rpf]").forEach((el) => {
    const k = el.dataset.rpf;
    const v = String(el.value || "").trim();
    if (k && v) fields[k] = v;
  });
  const now = Date.now();
  if (id) {
    const p = r.products.find((x) => x.id === id);
    if (!p) return rpCloseModal();
    p.name = name.slice(0, 60);
    p.fields = fields;
    p.updatedAt = now;
  } else {
    if (r.products.length >= 50) return toast("最多保存 50 个产品", "warn");
    const np = { id: rpNewId(), name: name.slice(0, 60), fields, createdAt: now, updatedAt: now };
    r.products.push(np);
    r.activeId = np.id;
  }
  r.overrides = {};
  rpCloseModal();
  rpCommit(true);
  toast(id ? "产品已更新" : "产品已添加", "ok");
}
function rpDeleteProduct(id, fromModal) {
  const r = rpS();
  const p = r.products.find((x) => x.id === id);
  if (!p) return;
  if (!confirm(`确认删除产品「${p.name}」？`)) return;
  r.products = r.products.filter((x) => x.id !== id);
  if (r.activeId === id) r.activeId = r.products[0] ? r.products[0].id : "";
  r.overrides = {};
  r.result = null;
  r.tokens = null;
  r.fields = [];
  r.values = {};
  r.rules = [];
  if (fromModal) rpCloseModal();
  rpCommit(false);
  toast("产品已删除", "ok");
}
async function rpPutProducts(list) {
  return api("/api/products", { method: "PUT", body: { products: list } });
}
// 保存产品后同步到云端（未登录时只写本地）
async function rpSyncCloud() {
  const r = rpS();
  if (!state.user || !state.token) return;
  r.cloud = "syncing";
  rpPaintCloud();
  try {
    await rpPutProducts(r.products);
    r.cloud = "ok";
  } catch (e) {
    r.cloud = "err";
    toast("已保存到本机，云端同步失败：" + e.message, "warn");
  }
  if ($("#rp-cloud")) rpPaintCloud();
}
// 登录后进入替换器：拉取云端产品，与本地合并（按更新时间取新），有差异再回写云端
async function rpCloudSync() {
  const r = rpS();
  if (!state.user || !state.token) {
    rpPaintCloud();
    return;
  }
  r.cloud = "syncing";
  rpPaintCloud();
  try {
    const res = await api("/api/products");
    const cloud = (res && res.products) || [];
    const merged = rpMerge(r.products, cloud);
    r.products = merged;
    if (!r.products.some((p) => p.id === r.activeId)) r.activeId = r.products[0] ? r.products[0].id : "";
    rpStoreLocal();
    const same =
      cloud.length === merged.length &&
      cloud.every((c) => merged.some((m) => m.id === c.id && Number(m.updatedAt) === Number(c.updatedAt)));
    if (!same) await rpPutProducts(merged);
    r.cloud = "ok";
  } catch (e) {
    r.cloud = "err";
  }
  if ((location.hash.slice(2) || "").split("/")[0].split("?")[0] === "replace") {
    rpPaintCloud();
    rpPaintProducts();
    if (r.autoRun && r.prompt) rpRun(true);
  }
}
async function rpLoadTemplatePrompt(id, idx) {
  const seq = state.routeSeq;
  try {
    const t = await api("/api/templates/" + encodeURIComponent(id));
    if (seq !== state.routeSeq || !t) return;
    const items = detailItems(t);
    const cur = items[idx] || items[0];
    if (!cur || !cur.promptZh) {
      toast("解锁这条提示词后，就能一键带入替换", "warn");
      return;
    }
    const r = rpS();
    r.prompt = cur.promptZh;
    r.source = `来自「${t.title}」· 提示词 ${Math.min(idx + 1, items.length)}`;
    rpRender();
    rpRun(true);
  } catch {
    /* 模板不存在或网络异常时保持可手动粘贴 */
  }
}
async function replacePage(q) {
  const r = rpS();
  rpLoadLocal();
  r.autoRun = false;
  r.result = null;
  r.tokens = null;
  r.fields = [];
  r.values = {};
  r.overrides = {};
  r.rules = [];
  r.ai = null;
  r.source = "";
  const tplId = q && q.get("tpl");
  rpRender();
  if (tplId) rpLoadTemplatePrompt(tplId, Number((q && q.get("i")) || 0));
  if (state.user && state.token) rpCloudSync();
}

async function route() {
  if (!state.ready) return;
  clearInterval(state.pollTimer);
  if (
    !location.hash.startsWith("#/login") &&
    !location.hash.startsWith("#/register") &&
    !location.hash.startsWith("#/reset-password")
  ) {
    clearInterval(state.codeTimer);
    state.codeTimer = null;
  }
  closeMenu();
  authbar();
  const h = location.hash.slice(2) || "";
  const [path, qs] = h.split("?");
  const q = new URLSearchParams(qs || "");
  const seg = path.split("/");
  if (seg[0] !== "login") state.loginNext = "";
  if (seg[0] !== "reset-password") state.resetNext = "";
  if (seg[0] !== "register") state.registerNext = "";
  if (seg[0] === "category")
    category(decodeURIComponent(seg[1] || "all"), q.get("q") || "", q.get("sort") || "hot", q.get("tag") || "");
  else if (seg[0] === "template") detail(decodeURIComponent(seg[1] || ""));
  else if (seg[0] === "pricing") pricingPage();
  else if (seg[0] === "login") login(q.get("next") || "", q.get("mode") || "");
  else if (seg[0] === "register") registerPage(q.get("next") || "");
  else if (seg[0] === "reset-password") resetPasswordPage(q.get("next") || "");
  else if (seg[0] === "me") me(q.get("order") || "");
  else if (seg[0] === "account") accountPage();
  else if (seg[0] === "admin") admin();
  else if (seg[0] === "about") aboutPage();
  else if (seg[0] === "replace") replacePage(q);
  else if (seg[0] === "terms" || seg[0] === "privacy" || seg[0] === "refund") legalPage(seg[0]);
  else home();
  scrollTo(0, 0);
}

async function boot() {
  // 兼容路径式入口（如 /templates/12/ 预渲染页跳回或直接访问），统一转成 hash 路由
  const pathHit = location.pathname.match(/^\/templates\/(\d+)\/?$/);
  if (pathHit && !location.hash) history.replaceState(null, "", "/#/template/" + pathHit[1]);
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
    // 协议页不依赖接口数据，接口异常时仍可阅读
    const head = (location.hash.slice(2) || "").split("?")[0].split("/")[0];
    if (head === "about" || head === "terms" || head === "privacy" || head === "refund") {
      state.ready = true;
      route();
      return;
    }
    $("#app").innerHTML = errorCard("暂时无法连接服务", e.message, '<button class="btn btn-primary" onclick="boot()">重新加载</button>');
    return;
  }
  route();
}

addEventListener("hashchange", route);
// 后台模板编辑：支持直接粘贴剪贴板图片作为封面（不拦截带纯文本的图文复制）
document.addEventListener("paste", (e) => {
  if (!state.admin || state.admin.tab !== "templates" || state.admin.coverUploading) return;
  const cd = e.clipboardData;
  if (!cd || !cd.items) return;
  const items = Array.from(cd.items);
  const hasText = items.some((it) => it.kind === "string" && it.type === "text/plain" && String(cd.getData("text/plain") || "").trim());
  if (hasText) return;
  const imageItem = items.find((it) => it.kind === "file" && /^image\//.test(it.type));
  if (!imageItem) return;
  const file = imageItem.getAsFile();
  if (!file) return;
  e.preventDefault();
  uploadCoverFile(file);
});
document.addEventListener("click", (e) => {
  const a = e.target && e.target.closest ? e.target.closest(".nav a") : null;
  if (a) closeMenu();
});
boot();
