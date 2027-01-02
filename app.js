// LunaSol 前端：模板、用户、积分、订单、解锁、收藏全部走 API（API 地址见 config.js）
const API = ((window.LS_CONFIG && window.LS_CONFIG.apiBase) || "").replace(/\/$/, "");
const $ = (s) => document.querySelector(s);
const state = {
  token: localStorage.getItem("ls_token") || "",
  user: null,
  catalog: { categories: [], templates: [], plans: [], platforms: [] },
  detail: null,
  platformId: localStorage.getItem("lunasol_platform_v1") || "",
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
  meUnlockedOpen: false,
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
  book: '<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15H6.5A2.5 2.5 0 0 0 4 20.5z"/><path d="M4 20.5A2.5 2.5 0 0 1 6.5 18H20v3H6.5A2.5 2.5 0 0 1 4 20.5z"/>',
  clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
  coin: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5v9M9.5 10.2c0-1 1.1-1.8 2.5-1.8s2.5.8 2.5 1.8-1 1.6-2.5 1.8-2.5.8-2.5 1.8 1.1 1.8 2.5 1.8 2.5-.8 2.5-1.8"/>',
  coins: '<circle cx="12" cy="12" r="8"/><path d="M10 8.3 12 10.7l2-2.4"/><path d="M10 11.7h4M10 14.2h4"/><path d="M12 10.7v4.6"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
  box: '<path d="M4 8.5 12 4l8 4.5v7L12 20l-8-4.5v-7z"/><path d="m4 8.5 8 4.5 8-4.5"/><path d="M12 13v7"/>',
  image: '<rect x="3" y="4" width="18" height="16" rx="3"/><circle cx="8.5" cy="9.5" r="1.5"/><path d="m21 16-4.5-4.5L7 20"/>',
  refresh: '<path d="M20 11a8 8 0 1 0-2.4 5.8"/><path d="M20 5v6h-6"/>',
  alipay: '<rect x="4" y="4" width="6.5" height="6.5" rx="1.4"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.4"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="1.4"/><path d="M13.5 13.5h3v3h-3zM19 13.5v.01M13.5 19v.01M18 19h1.5v1.5"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  edit: '<path d="M4 20h4L18.5 9.5l-4-4L4 16v4z"/><path d="m13.5 6.5 4 4"/>',
  expand: '<path d="M15 3h6v6"/><path d="M9 21H3v-6"/><path d="M21 3l-7 7"/><path d="M3 21l7-7"/>',
  scroll: '<rect x="7" y="3" width="10" height="18" rx="5"/><path d="M12 7v3"/><path d="M12 10l-1.5-1.5M12 10l1.5-1.5"/>',
  minimize: '<path d="M15 9h6V3"/><path d="M9 21H3v-6"/><path d="M9 9 3 3"/><path d="m21 21-6-6"/>',
  trash: '<path d="M4 7h16"/><path d="M9 7V5h6v2"/><path d="M6.5 7l1 12h9l1-12"/>',
  upload: '<path d="M12 16V4"/><path d="m7.5 8.5 4.5-4.5 4.5 4.5"/><path d="M5 20h14"/>',
  download: '<path d="M12 4v12"/><path d="m7.5 11.5 4.5 4.5 4.5-4.5"/><path d="M5 20h14"/>',
  eye: '<path d="M2.5 12S6 6 12 6s9.5 6 9.5 6-3.5 6-9.5 6-9.5-6-9.5-6z"/><circle cx="12" cy="12" r="2.6"/>',
  eyeOff: '<path d="M3 3l18 18"/><path d="M10.6 10.6a2 2 0 0 0 2.8 2.8"/><path d="M9.7 5.2A9.8 9.8 0 0 1 12 5c5.5 0 9 7 9 7a12 12 0 0 1-2.4 3.2"/><path d="M6.5 6.5C3.8 8.2 2.5 12 2.5 12c.7 1.6 3.3 5.8 7.3 6.7"/>',
  share: '<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.6 13.5 6.8 4M15.4 6.5l-6.8 4"/>',
  target: '<circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2.4"/><path d="M12 2.5v2.5M12 19v2.5M2.5 12H5M19 12h2.5"/>',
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
/* ---------------- 前端路由（History API，无 # 路径） ---------------- */
// 地址形态：/、/pricing、/category?id=all&q=…、/template?id=12、/pay?order=LS…、/me?order=LS…
// 每个固定路径在仓库根目录都有对应的静态入口 html（GitHub Pages 直接返回 200），未知路径由 404.html 的 SPA 壳兜底
const ROUTE_HEADS = new Set([
  "", "pricing", "replace", "me", "account", "admin", "about", "login", "register", "reset-password",
  "create", "advocate", "template", "category", "pay", "terms", "privacy", "refund", "disclaimer",
  "contribution", "ip", "advocate-terms",
]);
function decodeRouteSeg(s) {
  try {
    return decodeURIComponent(String(s || ""));
  } catch {
    return String(s || "");
  }
}
function currentRoute() {
  let path = location.pathname || "/";
  if (path.endsWith("/index.html")) path = path.slice(0, -10) || "/";
  else if (path.endsWith(".html")) path = path.slice(0, -5) || "/";
  path = path.replace(/\/+$/, "") || "/";
  const seg = path.split("/").filter(Boolean);
  const q = new URLSearchParams(location.search.replace(/^\?/, ""));
  return { path, seg, q, head: seg[0] || "" };
}
function navigate(to, opts = {}) {
  const url = String(to || "/");
  const cur = location.pathname + location.search;
  if (opts.replace) history.replaceState(null, "", url);
  else if (url !== cur) history.pushState(null, "", url);
  route();
}
// 旧版 #/ 链接兼容：把已分享出去的 hash 地址转成新路径（#/template/12 → /template?id=12）
function legacyHashToPath(hash) {
  const raw = String(hash || "").replace(/^#\/?/, "");
  if (!raw) return "/";
  const qi = raw.indexOf("?");
  const pathPart = qi >= 0 ? raw.slice(0, qi) : raw;
  const qs = qi >= 0 ? raw.slice(qi + 1) : "";
  const seg = pathPart.split("/").filter(Boolean).map(decodeRouteSeg);
  const head = seg[0] || "";
  const sp = new URLSearchParams(qs);
  if (head === "category") {
    const id = seg[1] || sp.get("id") || "all";
    sp.delete("id");
    sp.set("id", id);
    return "/category?" + sp.toString();
  }
  if (head === "template") {
    const id = seg[1] || sp.get("id") || "";
    sp.delete("id");
    const extra = sp.toString();
    return "/template?id=" + encodeURIComponent(id) + (extra ? "&" + extra : "");
  }
  if (head === "pay") {
    const order = seg[1] || sp.get("order") || "";
    sp.delete("order");
    const extra = sp.toString();
    const query = [order ? "order=" + encodeURIComponent(order) : "", extra].filter(Boolean).join("&");
    return "/pay" + (query ? "?" + query : "");
  }
  if (head === "me" && seg[1]) {
    sp.delete("order");
    return "/me?order=" + encodeURIComponent(seg[1]) + (sp.toString() ? "&" + sp.toString() : "");
  }
  const rest = seg.map((x) => encodeURIComponent(x)).join("/");
  return "/" + rest + (qs ? "?" + qs : "");
}
function normalizeLegacyHash() {
  if (!location.hash || !location.hash.startsWith("#/")) return;
  history.replaceState(null, "", legacyHashToPath(location.hash));
}
// 登录页地址：带上 next，登录成功后自动回到来源页（仅允许站内路径）
function safeNext(raw) {
  let s = String(raw || "").trim();
  if (s.startsWith("#/")) s = s.slice(1); // 兼容旧 #/xxx 形式
  if (!s || s.length > 300) return "";
  if (!/^\/[A-Za-z0-9/_\-.?=&%]*$/.test(s)) return "";
  if (s.startsWith("//")) return "";
  if (s === "/login" || s.startsWith("/login?") || s === "/register" || s.startsWith("/register?")) return "";
  return s;
}
function loginHref(next) {
  const cur = typeof location !== "undefined" ? location.pathname + location.search : "";
  const auto = cur && cur !== "/" && !cur.startsWith("/login") && !cur.startsWith("/register") && !cur.startsWith("/reset-password") ? cur : "";
  const target = safeNext(next || auto);
  return target ? `/login?next=${encodeURIComponent(target)}` : "/login";
}
function goLogin(next) {
  navigate(loginHref(next));
}

async function api(path, opts = {}) {
  const headers = {};
  const isForm = typeof FormData !== "undefined" && opts.body instanceof FormData;
  if (opts.body !== undefined && !isForm) headers["Content-Type"] = "application/json";
  if (state.token) headers.Authorization = "Bearer " + state.token;
  if (opts.headers && typeof opts.headers === "object") Object.assign(headers, opts.headers);
  let res;
  let timer = null;
  const ctrl = typeof AbortController !== "undefined" && opts.timeoutMs ? new AbortController() : null;
  if (ctrl) timer = setTimeout(() => ctrl.abort(), opts.timeoutMs);
  try {
    res = await fetch(API + path, {
      method: opts.method || "GET",
      headers,
      body: opts.body === undefined ? undefined : isForm ? opts.body : JSON.stringify(opts.body),
      signal: ctrl ? ctrl.signal : undefined,
    });
  } catch (e) {
    if (timer) clearTimeout(timer);
    if (e && e.name === "AbortError") throw new Error("请求超时，请检查网络后重试");
    throw new Error("网络异常，请稍后重试");
  }
  let data = null;
  try {
    data = await res.json();
  } catch {
    /* 非 JSON 响应 */
  }
  if (timer) clearTimeout(timer);
  if (res.status === 401 && state.token) clearAuth();
  if (!res.ok) {
    const err = new Error((data && data.error) || `请求失败（${res.status}）`);
    err.status = res.status;
    err.data = data || null;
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
  const seg = currentRoute().seg;
  let key = "home";
  if (seg[0] === "category" || seg[0] === "template") key = "templates";
  else if (seg[0] === "pricing" || seg[0] === "pay") key = "pricing";
  else if (seg[0] === "me" || seg[0] === "account" || seg[0] === "advocate") key = "me";
  else if (seg[0] === "admin") key = "admin";
  else if (seg[0] === "about") key = "about";
  else if (seg[0] === "replace") key = "replace";
  else if (seg[0] === "create") key = "templates"; // 上传模板入口在页脚，归在模板库下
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
      ? `<a class="user-chip" href="/me" title="${esc(u.email)}"><span class="avatar">${avatarInner(u)}</span><span class="user-meta"><span class="user-email">${esc(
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
  // 长图轮播：封面固定 9:16 展示
  if (String(r || "").trim().toLowerCase() === "long") return "9 / 16";
  const m = /^([1-9]\d?):([1-9]\d?)$/.exec(normalizeRatio(r));
  return m ? `${m[1]} / ${m[2]}` : "";
}
function ratioLabel(r) {
  return normalizeRatio(r) || "原图";
}
// 长图轮播统一按 9:16 处理（兼容早期以 3:4 入库的模板）
function tplRatio(t) {
  return t && (t.coverMotion === "long" || t.ratio === "long") ? "9:16" : t && t.ratio;
}
function tplRatioLabel(t) {
  return ratioLabel(tplRatio(t));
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
  // 每张图包一层 cell：WebKit 里 grid 子项 img 的 height:100% 会按整个网格高度而不是行高解析，
  // 直接放 img 会在 iPhone 上被放大裁切；用绝对定位铺满 cell 保证各浏览器都完整显示
  return `<div class="collage collage-${list.length}">${list
    .map((x) => `<span class="collage-cell"><img src="${esc(mediaUrl(x))}" alt="" loading="lazy" draggable="false"></span>`)
    .join("")}</div>`;
}
function coverHtml(t, extra = "") {
  const long = !!(t && t.coverMotion === "long" && String(t.cover || "").trim());
  const src = mediaUrl(t.cover);
  const css = long ? "9 / 16" : ratioToCss(t.ratio);
  const auto = !long && !css && !!src;
  const imgs = src ? [] : collageImages(t);
  let inner;
  let cls = `cover ${extra}`;
  if (src) {
    inner = `<img src="${esc(src)}" alt="${esc(t.title)}" loading="lazy"${long ? ' onload="coverLongInit(this)"' : ""}>`;
    if (auto) cls += " cover-auto";
    if (long) cls += " cover-long";
  } else if (imgs.length) {
    inner = collageHtml(imgs);
    cls += " cover-collage";
  } else {
    inner = esc(t.icon || "");
  }
  // 有图时统一白底：透明底 PNG/WebP 的插画不会被分类主题色染成彩色底；仅无图占位才用分类主题色
  const bg = src || imgs.length ? "background:#fff" : coverBg(t);
  return `<div class="${cls}" style="${bg}${css ? `;--ratio:${css}` : ""}">${inner}</div>`;
}
// 长图轮播：量出封面图完整高度，算出需要滑动的距离与匀速下滑时长（写入 CSS 变量，悬停时由 CSS transition 播放）
function coverLongInit(img) {
  if (!img || typeof img.closest !== "function") return;
  const box = img.closest(".cover-long");
  if (!box) return;
  const measure = () => {
    if (!img.naturalWidth || !img.naturalHeight) return;
    const w = box.clientWidth || 0;
    const h = box.clientHeight || 0;
    if (!w || !h) return;
    const fullH = (img.naturalHeight * w) / img.naturalWidth;
    const shift = Math.max(0, Math.round(fullH - h));
    // 缓慢匀速下滑：约 70px/s，极短长图不低于 4s、超长图最长 80s，避免 9 屏整组几秒就滑完
    const dur = Math.min(80, Math.max(4, shift / 70));
    box.style.setProperty("--pan-shift", shift + "px");
    box.style.setProperty("--pan-time", dur.toFixed(1) + "s");
  };
  if (img.complete && img.naturalWidth) measure();
  else img.addEventListener("load", measure, { once: true });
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
  return `<a class="card" href="/template?id=${encodeURIComponent(t.id)}">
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
      <div class="card-foot"><span>${esc(tplRatioLabel(t))}</span><span>全模型通用</span></div>
    </div>
  </a>`;
}
function cats(on) {
  const list = state.catalog.categories;
  return `<div class="cats"><a class="${on === "all" ? "on" : ""}" href="/category?id=all">全部</a>${list
    .map(
      (c) =>
        `<a class="${on === c.id ? "on" : ""}" href="/category?id=${encodeURIComponent(c.id)}">${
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
      : s === "refunded"
        ? '<span class="status status-closed">已退款</span>'
        : '<span class="status status-pending">待支付</span>';
}
// 方案价格以服务端下发（一人付 /product 或站内兜底方案）为准，页面文案不再写死价格
function foreverPriceLabel() {
  const p = (state.catalog.plans || []).find((x) => x.forever);
  return p && p.price != null ? `${p.price} 元` : "";
}
function pointsPlanSummary() {
  const packs = (state.catalog.plans || []).filter((x) => !x.forever);
  return packs.length ? packs.map((x) => `${x.price} 元 = ${x.points} 积分`).join("、") : "以定价页展示为准";
}
function catHref(id, params = {}) {
  const sp = new URLSearchParams();
  sp.set("id", id || "all");
  Object.keys(params).forEach((k) => {
    if (params[k]) sp.set(k, params[k]);
  });
  return `/category?${sp.toString()}`;
}

/* ---------------- 首页 / 分类 / 定价 ---------------- */

function heroSearch(e) {
  e.preventDefault();
  const q = ($("#q") && $("#q").value.trim()) || "";
  navigate(q ? catHref("all", { q }) : "/category?id=all");
  return false;
}
function categorySearch(e, id) {
  e.preventDefault();
  const q = ($("#cat-q") && $("#cat-q").value.trim()) || "";
  const tag = ($("#cat-tag") && $("#cat-tag").value) || "";
  navigate(catHref(id, { q, tag }));
  return false;
}
/* ---------------- 瀑布流布局 ---------------- */
// 卡片封面比例各不相同（1:1、3:4、长图等），等高网格会留下大块空白；
// 这里按每张卡片实际高度给 grid-row-end 设置跨度（2px 行高 + dense 回填），形成错落紧凑的瀑布流
let masonryRaf = 0;
function layoutMasonry() {
  document.querySelectorAll(".grid").forEach((grid) => {
    const cards = Array.from(grid.children).filter((el) => el.classList && el.classList.contains("card"));
    if (!cards.length) return;
    const cs = getComputedStyle(grid);
    const gap = parseFloat(cs.getPropertyValue("--masonry-gap")) || 22;
    const unit = 2; // 与 CSS `.grid.masonry{grid-auto-rows:2px}` 保持一致（2px 粒度兼顾精度与行数）
    grid.classList.add("masonry");
    cards.forEach((c) => {
      c.style.gridRowEnd = "auto";
    });
    const spans = cards.map((c) => Math.max(2, Math.ceil((c.getBoundingClientRect().height + gap) / unit)));
    cards.forEach((c, i) => {
      c.style.gridRowEnd = "span " + spans[i];
    });
  });
}
function scheduleMasonry() {
  cancelAnimationFrame(masonryRaf);
  masonryRaf = requestAnimationFrame(layoutMasonry);
}

/* ---------------- 首页活动横条：注册 + 关注官方小红书，加微信领 100 积分兑换码 ---------------- */
const PROMO_XHS_URL = "https://xhslink.com/o/AWLhvLaj5W1";
const PROMO_KF_QR = "/assets/wechat-kf-qr.png";
// 活动截止 2027-02-14 23:59:59（北京时间）；到期后横条自动隐藏，避免过期活动继续展示
const PROMO_END_AT = new Date("2027-02-14T23:59:59+08:00").getTime();
function promoActive() {
  return Date.now() <= PROMO_END_AT;
}
function promoBannerHtml() {
  if (!promoActive()) return "";
  return `<section class="promo-bar" aria-label="新年福利：注册并关注官方小红书，加微信领 100 积分兑换码">
    <span class="promo-tag">${ico("sparkle")} 新年福利</span>
    <div class="promo-copy">
      <p class="promo-title">注册并关注官方小红书，加微信领 <b>100 积分兑换码</b></p>
      <p class="promo-sub">1月1日 – 2月14日 · 兑换码在「定价」页兑换</p>
    </div>
    <div class="promo-actions">
      <a class="promo-btn promo-btn-ghost" href="${PROMO_XHS_URL}" target="_blank" rel="noopener noreferrer"><img src="/assets/platforms/logo-xiaohongshu.png" alt="" width="16" height="16" loading="lazy" decoding="async">关注小红书</a>
      <button class="promo-btn promo-btn-solid" type="button" onclick="openKfModal()">${ico("mail")} 加微信领码</button>
    </div>
  </section>`;
}
function openKfModal() {
  if (!promoActive()) return;
  const old = $("#promo-kf-modal");
  if (old) old.remove();
  document.body.insertAdjacentHTML(
    "beforeend",
    `<div class="promo-modal" id="promo-kf-modal" role="presentation" onclick="if(event.target===this)kfCloseModal()">
      <div class="kf-card" role="dialog" aria-modal="true" aria-label="添加官方微信领取 100 积分兑换码" tabindex="-1" onkeydown="if(event.key==='Escape')kfCloseModal()">
        <button type="button" class="kf-close" aria-label="关闭" onclick="kfCloseModal()">${ico("close")}</button>
        <span class="kf-badge">${ico("sparkle")} 新年福利 · 1.1 – 2.14</span>
        <h3>添加官方微信</h3>
        <p class="kf-lead">扫码添加微信，领取 <b>100 积分兑换码</b></p>
        <div class="kf-qr-box"><img class="kf-qr" src="${PROMO_KF_QR}" alt="LunaSol 官方微信二维码" width="656" height="656" decoding="async"></div>
        <p class="kf-qr-tip">打开微信「扫一扫」添加官方微信</p>
        <div class="kf-source" aria-label="添加好友时备注从哪里认识 LunaSol">
          <p class="kf-source-title">添加时备注从哪里认识 LunaSol：</p>
          <div class="kf-source-chips" role="group" aria-label="选择来源">
            <button type="button" class="kf-chip" data-src="小红书" aria-pressed="false" onclick="kfPickSource(this)">小红书</button>
            <button type="button" class="kf-chip" data-src="抖音" aria-pressed="false" onclick="kfPickSource(this)">抖音</button>
            <button type="button" class="kf-chip" data-src="SolHub" aria-pressed="false" onclick="kfPickSource(this)">SolHub</button>
            <button type="button" class="kf-chip" data-src="X" aria-pressed="false" onclick="kfPickSource(this)">X</button>
            <button type="button" class="kf-chip" data-src="其他" aria-pressed="false" onclick="kfPickSource(this)">其他</button>
          </div>
          <p class="kf-source-tip">示例：<b>小红书 + 你的昵称</b></p>
        </div>
        <ol class="kf-steps">
          <li><b>1</b><span>活动期间注册 LunaSol 账号</span></li>
          <li><b>2</b><span>关注 LunaSol 官方小红书</span></li>
          <li><b>3</b><span>扫码添加微信，备注来源后领取 100 积分兑换码</span></li>
        </ol>
        <div class="kf-actions">
          <a class="btn btn-ghost" href="${PROMO_XHS_URL}" target="_blank" rel="noopener noreferrer"><img src="/assets/platforms/logo-xiaohongshu.png" alt="" width="16" height="16" loading="lazy" decoding="async">关注小红书</a>
          <button class="btn btn-primary" type="button" onclick="kfCloseModal()">知道了</button>
        </div>
        <p class="kf-foot">兑换码在「定价」页输入，100 积分即时到账</p>
      </div>
    </div>`,
  );
  document.body.style.overflow = "hidden";
  const card = document.querySelector("#promo-kf-modal .kf-card");
  if (card) card.focus();
}
function kfCloseModal() {
  const el = $("#promo-kf-modal");
  if (el) el.remove();
  document.body.style.overflow = "";
}
// 选择来源：选中后把「来源 + 你的昵称」写入示例，提醒用户在微信好友验证里备注来源
function kfPickSource(btn) {
  if (!btn) return;
  const box = btn.closest(".kf-source");
  if (!box) return;
  const chips = box.querySelectorAll(".kf-chip");
  for (let i = 0; i < chips.length; i++) {
    const on = chips[i] === btn;
    chips[i].classList.toggle("on", on);
    chips[i].setAttribute("aria-pressed", on ? "true" : "false");
  }
  const tip = box.querySelector(".kf-source-tip b");
  if (tip) tip.textContent = `${btn.dataset.src} + 你的昵称`;
}

/* ---------------- 首页「换个产品，真的能出图」效果对比区 ---------------- */
// 数据来源：后台给模板录入「效果示例」effect = [{ before, after, label }]，首页取前 3 个有示例的模板
function effectCompareItems() {
  const ts = state.catalog.templates || [];
  const out = [];
  for (const t of ts) {
    let list = [];
    try {
      list = typeof t.effect === "string" ? JSON.parse(t.effect || "[]") : t.effect || [];
    } catch {
      list = [];
    }
    if (!Array.isArray(list) || !list.length) continue;
    const items = list.filter((x) => x && x.before && x.after);
    if (!items.length) continue;
    out.push({ t, items });
    if (out.length >= 3) break;
  }
  return out;
}
function effectCompareHtml() {
  const groups = effectCompareItems();
  if (!groups.length) return "";
  const isDetailT = (t) => /详情/.test(String(t.catName || "")) || String(t.cat || "") === "detail";
  const detailIdx = groups.findIndex(({ t }) => isDetailT(t));
  const cards = groups
    .map(({ t, items }, gi) => {
      const first = items[0];
      const isDetail = isDetailT(t);
      const before = esc(mediaUrl(first.before));
      const tall = !!first.tall;
      const beforeHover = !!first.beforeHover;
      const strip = !!first.strip;
      const labelRaw = (Array.isArray(first.label) ? first.label.join(" ") : String(first.label || "")).trim().replace(/^0(\d) · 韩系清冷精华详情页（共 9 段）$/, "第 $1 段").replace(/^整组长图 · 放在框内上下滚动查看整组 9 段$/, "整组长图 · 可在框内上下滚动查看");
      let preview = "";
      if (strip) {
        preview = `<div class="ec-strip ec-strip-scroll" role="region" aria-label="整组详情页长图" tabindex="0"><img class="ec-strip-img" src="${esc(mediaUrl(first.after))}" alt="整组详情页长图" loading="lazy" decoding="async" draggable="false"><span class="ec-tall-hint">在框内上下滚动看整组</span></div>`;
      } else if (tall) {
        preview = `<div class="ec-shot ec-after ec-shot-hover">
          <img class="ec-after-img" src="${esc(mediaUrl(first.after))}" alt="用这组提示词生成的效果图" loading="lazy" decoding="async" draggable="false">
          <span class="ec-tag ec-tag-after">出图</span>
          <span class="ec-tall-hint">鼠标移上去上下查看整张长图</span>
        </div>`;
      } else {
        preview = `<div class="ec-shot ec-after"><img class="ec-after-img" src="${esc(mediaUrl(first.after))}" alt="用这组提示词生成的效果图" loading="lazy" decoding="async" draggable="false"><span class="ec-tag ec-tag-after">出图</span></div>`;
      }
      const beforeShot = strip
        ? ""
        : `<div class="ec-shot ec-before ec-shot-hover${beforeHover ? " ec-before-hover" : ""}">
            <img class="ec-before-img" src="${before}" alt="产品原图" loading="lazy" decoding="async" draggable="false">
            <span class="ec-tag">原图</span>
            ${beforeHover ? `<span class="ec-tall-hint">鼠标移上去上下查看</span>` : ""}
          </div>`;
      const arrowHtml = `<span class="ec-arrow" aria-hidden="true">${ico("arrow")}</span>`;
      const thumbs = items
        .map(
          (it, i) =>
            `<button type="button" class="ec-thumb${i === 0 ? " on" : ""}" data-ec-idx="${i}" data-ec-after="${esc(mediaUrl(it.after))}" data-ec-before="${esc(mediaUrl(it.before))}" data-ec-label="${esc(Array.isArray(it.label) ? it.label.join(" ") : it.label || "")}" data-ec-tall="${it.tall ? "1" : ""}" data-ec-strip="${it.strip ? "1" : ""}" data-ec-bhover="${it.beforeHover ? "1" : ""}" aria-label="查看第 ${i + 1} 组出图" aria-pressed="${i === 0 ? "true" : "false"}" onclick="ecPick(this)"><img src="${esc(mediaUrl(it.after))}" alt="" loading="lazy" decoding="async" draggable="false"></button>`,
        )
        .join("");
      const single = items.length === 1;
      const head = `<a class="ec-head" href="/template?id=${encodeURIComponent(t.id)}">
          <span class="ec-cat">${esc(t.catName || "")}</span>
          <strong>${esc(t.title)}</strong>
          <span class="ec-more">查看模板 ${ico("arrow")}</span>
        </a>`;
      const thumbsHtml = single ? "" : `<div class="ec-thumbs" role="group" aria-label="更多出图">${thumbs}</div>`;
      return `<article class="ec-card${isDetail ? " ec-card-detail" : ""}${tall ? " ec-card-tall" : ""}${strip ? " ec-card-strip" : ""}" data-ec-group="${gi}">
        ${head}
        <div class="ec-stage">${beforeShot}${arrowHtml}${preview}</div>
        ${thumbsHtml}
        <p class="ec-label${labelRaw ? "" : " is-empty"}">${esc(labelRaw)}</p>
      </article>`;
    })
    .join("");
  return `<section class="section effect-compare${detailIdx >= 0 ? " ec-layout-detail" : ""}" aria-label="换成你的产品也能出图">
    <div class="section-head"><div><h2>换成你的产品，一样出片</h2><p>左边是随手拍的产品原图，右边是用模板提示词生成的效果图</p></div></div>
    <div class="ec-grid">${cards}</div>
    <p class="ec-note">* 示例为真实使用效果；实际效果会因 AI 工具、模型与提示词微调略有差异。</p>
  </section>`;
}
function ecPick(btn) {
  const card = btn.closest(".ec-card");
  if (!card) return;
  const idx = Number(btn.dataset.ecIdx || 0);
  // 详情页卡片：图与文字在网格中，切换时重建该卡片的预览与说明
  if (card.classList.contains("ec-card-detail")) {
    const thumbs = [...card.querySelectorAll(".ec-thumb")];
    thumbs.forEach((x) => {
      const on = x === btn;
      x.classList.toggle("on", on);
      x.setAttribute("aria-pressed", on ? "true" : "false");
    });
    ecRenderCard(card, btn, idx);
    return;
  }
  // 其他卡片：只切换出图与说明
  const after = card.querySelector(".ec-after-img");
  const beforeImg = card.querySelector(".ec-before-img");
  const label = card.querySelector(".ec-label");
  const thumbs = card.querySelectorAll(".ec-thumb");
  for (let i = 0; i < thumbs.length; i++) {
    const on = thumbs[i] === btn;
    thumbs[i].classList.toggle("on", on);
    thumbs[i].setAttribute("aria-pressed", on ? "true" : "false");
  }
  if (after && btn.dataset.ecAfter) after.src = btn.dataset.ecAfter;
  if (beforeImg && btn.dataset.ecBefore) beforeImg.src = btn.dataset.ecBefore;
  if (label) {
    const t = (btn.dataset.ecLabel || "").trim().replace(/^0(\d) · 韩系清冷精华详情页（共 9 段）$/, "第 $1 段").replace(/^整组长图 · 放在框内上下滚动查看整组 9 段$/, "整组长图 · 可在框内上下滚动查看");
    label.textContent = t;
    label.classList.toggle("is-empty", !t);
  }
  const stripWrap = card.querySelector(".ec-strip-img");
  if (stripWrap && btn.dataset.ecAfter) stripWrap.src = btn.dataset.ecAfter;
  // 切换长图悬停状态
  card.classList.toggle("ec-card-tall", !!btn.dataset.ecTall);
  card.classList.toggle("ec-card-strip", !!btn.dataset.ecStrip);
}
// 长图滚动容器：按容器宽度设置图片高度（整图比例约 360:4694 ≈ 13:1）确保可滚动
function ecSizeStrip(card) {
  const box = card && card.querySelector(".ec-strip-scroll");
  const img = box && box.querySelector(".ec-strip-img");
  if (!box || !img) return;
  const w = box.clientWidth || 320;
  img.style.height = Math.round(w * (4694 / 360)) + "px";
}
// 详情页卡片：按当前选中的缩略图重建「原图 / 出图区 / 说明」
function ecRenderCard(card, btn, idx) {
  const after = btn.dataset.ecAfter || "";
  const before = btn.dataset.ecBefore || "";
  const isStrip = !!btn.dataset.ecStrip;
  const isTall = !!btn.dataset.ecTall || isStrip;
  const labelText = (btn.dataset.ecLabel || "").trim().replace(/^0(\d) · 韩系清冷精华详情页（共 9 段）$/, "第 $1 段").replace(/^整组长图 · 放在框内上下滚动查看整组 9 段$/, "整组长图 · 可在框内上下滚动查看");
  card.classList.toggle("ec-card-strip", isStrip);
  card.classList.toggle("ec-card-tall", isTall);
  let stage = card.querySelector(".ec-stage");
  const beforeHover = !!btn.dataset.ecBhover;
  const beforeHtml = `<div class="ec-shot ec-before ec-shot-hover${beforeHover ? " ec-before-hover" : ""}">
        <img class="ec-before-img" src="${esc(before)}" alt="产品原图" loading="lazy" decoding="async" draggable="false">
        <span class="ec-tag">原图</span>
        ${beforeHover ? `<span class="ec-tall-hint">鼠标移上去上下查看</span>` : ""}
      </div>`;
  const arrowHtml = `<span class="ec-arrow" aria-hidden="true">${ico("arrow")}</span>`;
  const afterHtml = isStrip
    ? `<div class="ec-strip ec-strip-scroll" role="region" aria-label="整组详情页长图" tabindex="0"><img class="ec-strip-img" src="${esc(after)}" alt="整组详情页长图" loading="lazy" decoding="async" draggable="false"><span class="ec-tall-hint">在框内上下滚动看整组</span></div>`
    : `<div class="ec-shot ec-after ec-shot-hover">
        <img class="ec-after-img" src="${esc(after)}" alt="用这组提示词生成的效果图" loading="lazy" decoding="async" draggable="false">
        <span class="ec-tag ec-tag-after">出图</span>
        ${isTall ? `<span class="ec-tall-hint">鼠标移上去上下查看整张长图</span>` : ""}
      </div>`;
  // 整组长图模式：原图/箭头不显示，长图铺满卡片（3:4 容器内滚动）
  const html = isStrip ? afterHtml : beforeHtml + arrowHtml + afterHtml;
  if (!stage) {
    stage = document.createElement("div");
    stage.className = "ec-stage";
    const thumbs = card.querySelector(".ec-thumbs");
    card.insertBefore(stage, thumbs || card.querySelector(".ec-label"));
  }
  stage.innerHTML = html;
  ecSizeStrip(card);
  const label = card.querySelector(".ec-label");
  if (label) {
    label.textContent = labelText;
    label.classList.toggle("is-empty", !labelText);
  }
}
function home() {
  setTitle("");
  state.routeSeq++;
  const ts = [...state.catalog.templates].sort((a, b) => b.unlocks - a.unlocks);
  const totalTpl = state.catalog.templates.length;
  const totalCat = state.catalog.categories.length;
  const hotTags = tagCounts(state.catalog.templates).slice(0, 8);
  $("#app").innerHTML = `
  ${promoBannerHtml()}
  <section class="hero">
    <h1>选一套模板，就能做出<span class="grad">能上架的图</span></h1>
    <p class="hero-sub">电商主图、详情页、海报、包装与社媒图……AI 提示词模板已按场景配好，解锁即用，中英文一键复制。</p>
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
    <div class="hero-steps" aria-label="使用步骤">
      <span><b>1</b>选模板</span><i>${ico("chev")}</i>
      <span><b>2</b>复制提示词</span><i>${ico("chev")}</i>
      <span><b>3</b>用替换器换产品信息</span><i>${ico("chev")}</i>
      <span><b>4</b>在 AI 里直接出图</span>
    </div>
    <div class="hero-points">
      <span>${ico("check")} ${totalTpl} 个模板持续更新</span>
      <span>${ico("check")} 场景化模板，选好直接用</span>
      <span>${ico("check")} 不按月订阅，${foreverPriceLabel() || "一次买断"}永久解锁全站</span>
    </div>
  </section>
  ${aiMarqueeHtml()}
  ${effectCompareHtml()}
  <section class="section">
    <div class="section-head"><div><h2>按场景找模板</h2><p>覆盖 ${totalCat} 个高频设计场景，快速定位所需提示词</p></div></div>
    ${cats("all")}
  </section>
  <section class="section">
    <div class="section-head"><div><h2>热门模板</h2><p>设计师正在使用的提示词</p></div><a class="link-more" href="/category?id=all">查看全部 ${ico("arrow")}</a></div>
    <div class="grid">${ts.map(card).join("") || emptyState("image", "暂无模板", "模板正在准备中，请稍后再来")}</div>
  </section>
  <section class="section">
    <div class="section-head center"><div><h2>选择适合你的方案</h2><p>按需购买积分包，或一次解锁全站</p></div></div>
    ${pricingHtml()}
  </section>
  <section class="cta-band">
    <div><h3>${foreverPriceLabel() || ""}永久解锁全站提示词</h3><p>一次开通，全站模板全部可用，并覆盖后续新增内容</p></div>
    <a class="btn btn-light btn-lg" href="/pricing">查看方案 ${ico("arrow")}</a>
  </section>
  <section class="faq">${faqHtml()}</section>`;
  initAiMarquee();
  layoutMasonry();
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
        <button class="btn ${hot ? "btn-light" : "btn-ghost"} btn-block" onclick="buy('${esc(p.id)}', this)">支付宝购买</button>
      </div>`;
    })
    .join("")}</div>`;
}
function faqHtml() {
  return `<h2>常见问题</h2>
    <div class="faq-item"><h3>积分怎么获得？</h3><p>购买积分包后自动到账：${esc(pointsPlanSummary())}。每个模板按所含图片与提示词数量单独定价（标价见模板详情页），解锁时按该标价扣除积分。</p></div>
    <div class="faq-item"><h3>解锁模板后有效期多久？</h3><p>单模板解锁后永久可见，可反复查看并一键复制中英文提示词。</p></div>
    <div class="faq-item"><h3>永久订阅和积分包有什么区别？</h3><p>永久订阅 ${esc(foreverPriceLabel())}一次开通，解锁全站全部提示词并覆盖后续新增；积分包按需购买，用于单独解锁模板。</p></div>`;
}
/* ---------------- 兑换码：定价页兑换 ---------------- */
function redeemBoxHtml() {
  return `<section class="redeem-row" aria-label="兑换码兑换">
    <form class="redeem-form" onsubmit="return redeemSubmit(event)" novalidate>
      <label class="redeem-label" for="redeem-code">兑换码</label>
      <input id="redeem-code" autocomplete="off" spellcheck="false" maxlength="24" placeholder="输入兑换码" aria-label="兑换码" oninput="formatRedeemInput(this)">
      <button id="redeem-btn" class="redeem-submit" type="submit">立即兑换</button>
    </form>
  </section>`;
}
function formatRedeemInput(inp) {
  if (!inp) return;
  let s = String(inp.value || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
  if (s.length > 14) s = s.slice(0, 14);
  let out = s;
  if (s.startsWith("LS") && s.length > 2) {
    const body = s.slice(2);
    const parts = body.match(/.{1,4}/g) || [];
    out = "LS-" + parts.join("-");
  }
  if (inp.value !== out) inp.value = out;
}
async function redeemSubmit(e) {
  if (e) e.preventDefault();
  if (!state.user) {
    toast("请先登录后再兑换", "warn");
    goLogin("/pricing");
    return false;
  }
  const inp = $("#redeem-code");
  let code = String((inp && inp.value) || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
  if (code.length === 12) code = "LS" + code;
  if (!code) {
    toast("请输入兑换码", "warn");
    return false;
  }
  if (!/^LS[A-Z0-9]{12}$/.test(code)) {
    toast("兑换码格式不正确，应为 LS-XXXX-XXXX-XXXX", "err");
    return false;
  }
  const btn = $("#redeem-btn");
  if (btn) {
    btn.disabled = true;
    btn.innerHTML = `<span class="spinner spinner-btn"></span> 兑换中…`;
  }
  try {
    const r = await api("/api/redeem", { method: "POST", body: { code } });
    if (r.user) {
      state.user = r.user;
      authbar();
    }
    toast(r.kind === "forever" ? "兑换成功，永久会员已开通" : `兑换成功，已到账 ${Number(r.points) || 0} 积分`, "ok");
    const y = window.scrollY || 0;
    pricingPage();
    scrollTo(0, y);
  } catch (err) {
    if (err.status === 401) return goLogin("/pricing");
    toast(err.message, "err");
    if (btn) {
      btn.disabled = false;
      btn.textContent = "立即兑换";
    }
  }
  return false;
}
function pricingPage() {
  setTitle("定价");
  state.routeSeq++;
  const u = state.user;
  $("#app").innerHTML = `
  <div class="page-head center">
    <h1>简单透明的价格</h1>
    <p>不同模板按所含图片与提示词数量分别定价，积分解锁；永久订阅一次解锁全站。</p>
    ${
      u
        ? `<div class="balance-banner">${ico("coin")} <span>当前${u.forever ? "已开通永久会员" : `积分余额 <strong>${u.points}</strong> 积分`}</span></div>`
        : ""
    }
  </div>
  ${pricingHtml()}
  ${redeemBoxHtml()}
  <p class="pricing-legal">虚拟商品即时交付，购买前请阅读<a href="/terms">《用户协议》</a>与<a href="/refund">《退款说明》</a>；完成支付即视为已确认积分、模板解锁与永久订阅一经到账不支持无理由退款。</p>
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
      <h1>${esc(title)}</h1>
      <p>共 ${ts.length} 个模板${kw ? `，搜索「${esc(q)}」` : ""}${tagSummary}</p>
    </div>
    <div class="cat-head-tools">
      <form class="inline-search" onsubmit="return categorySearch(event,'${esc(id)}')">
        ${ico("search")}
        <input id="cat-q" value="${esc(q || "")}" placeholder="搜索模板或标签" autocomplete="off">
        <input type="hidden" id="cat-tag" value="${esc(tagQ)}">
        <button class="btn btn-dark btn-sm" type="submit">搜索</button>
      </form>
    </div>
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
        activeTags.length ? esc(catHref(id, { q })) : "/category?id=all"
      }">${activeTags.length ? "清除标签筛选" : "查看全部模板"}</a>`,
    )
  }</div>`;
  layoutMasonry();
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
    `<span class="ai-pill"><img class="ai-logo" src="${esc(x.logo)}" alt="" width="18" height="18" loading="lazy" draggable="false">${esc(x.name)}</span>`;
  const group = (hidden) =>
    `<div class="ai-marquee-group"${hidden ? ' aria-hidden="true"' : ""}>${AI_TOOLS.map(chip).join("")}</div>`;
  return `<section class="ai-marquee" aria-label="适配所有生图 AI 工具，不限模型">
    <div class="ai-marquee-viewport">
      <div class="ai-marquee-track">${group(false)}${group(true)}</div>
    </div>
  </section>`;
}
// 模型轮播条：自动向左匀速滚动；支持鼠标 / 手指左右拖动（含惯性），松手后从当前位置继续自动轮播
const AI_MQ_SPEED = 42; // px/s
let aiMqStop = null;
function initAiMarquee() {
  if (aiMqStop) aiMqStop();
  const box = document.querySelector(".ai-marquee");
  const vp = box && box.querySelector(".ai-marquee-viewport");
  const track = vp && vp.querySelector(".ai-marquee-track");
  const group = track && track.querySelector(".ai-marquee-group");
  if (!box || !vp || !track || !group) return;
  const reduce = !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  let groupW = 0;
  const measure = () => {
    groupW = group.getBoundingClientRect().width || 0;
    if (groupW < 1) groupW = track.scrollWidth / 2;
  };
  measure();
  let offset = 0; // 当前 translateX（px），向左滚为负；回绕范围 (-groupW, 0]
  let dragging = false;
  let pointerId = null;
  let lastX = 0;
  let lastT = 0;
  let vel = 0; // px/ms
  let momentum = 0; // px/s
  let lastFrame = 0;
  let raf = 0;
  const apply = () => {
    track.style.transform = `translate3d(${offset.toFixed(2)}px,0,0)`;
  };
  const wrap = () => {
    if (groupW < 1) return;
    offset %= groupW;
    if (offset > 0) offset -= groupW;
  };
  apply();
  const onDown = (e) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    if (e.target && e.target.closest && e.target.closest("a,button")) return;
    dragging = true;
    pointerId = e.pointerId;
    momentum = 0;
    vel = 0;
    lastX = e.clientX;
    lastT = performance.now();
    box.classList.add("is-dragging");
    try {
      vp.setPointerCapture(e.pointerId);
    } catch {}
    if (e.cancelable) e.preventDefault();
  };
  const onMove = (e) => {
    if (!dragging || e.pointerId !== pointerId) return;
    const now = performance.now();
    const dx = e.clientX - lastX;
    if (!dx) return;
    offset += dx;
    wrap();
    apply();
    const dt = Math.max(1, now - lastT);
    vel = vel * 0.65 + (dx / dt) * 0.35;
    lastX = e.clientX;
    lastT = now;
    if (e.cancelable) e.preventDefault();
  };
  const onUp = (e) => {
    if (!dragging || (e && e.pointerId !== pointerId)) return;
    dragging = false;
    pointerId = null;
    box.classList.remove("is-dragging");
    if (Math.abs(vel) > 0.12) momentum = Math.max(-2400, Math.min(2400, vel * 1000));
    vel = 0;
  };
  vp.addEventListener("pointerdown", onDown);
  vp.addEventListener("pointermove", onMove);
  vp.addEventListener("pointerup", onUp);
  vp.addEventListener("pointercancel", onUp);
  vp.addEventListener("lostpointercapture", onUp);
  let ro = null;
  if (typeof ResizeObserver !== "undefined") {
    ro = new ResizeObserver(() => {
      measure();
      wrap();
      apply();
    });
    ro.observe(group);
  }
  const stop = () => {
    cancelAnimationFrame(raf);
    if (ro) ro.disconnect();
    if (aiMqStop === stop) aiMqStop = null;
  };
  const tick = (now) => {
    if (!vp.isConnected) return stop();
    raf = requestAnimationFrame(tick);
    const raw = (now - lastFrame) / 1000;
    const dt = raw > 0 ? Math.min(0.05, raw) : 0.016;
    lastFrame = now;
    if (!groupW) {
      measure();
      if (!groupW) return;
    }
    if (dragging) return;
    if (momentum) {
      offset += momentum * dt;
      momentum *= Math.exp(-dt * 3.4);
      if (Math.abs(momentum) < AI_MQ_SPEED * 1.5) momentum = 0;
      wrap();
      return apply();
    }
    if (reduce) return;
    offset -= AI_MQ_SPEED * dt;
    wrap();
    apply();
  };
  raf = requestAnimationFrame(tick);
  aiMqStop = stop;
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
  const css = ratioToCss(tplRatio(t));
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

// 长图类详情页（详情分类、长图轮播封面、或竖长比例模板）：左侧固定 9:16 展示，可点「展开」看完整长图
function isTallGallery(t) {
  if (!t) return false;
  if (t.coverMotion === "long") return true;
  if (t.cat === "detail") return true;
  const css = ratioToCss(tplRatio(t));
  if (!css) return false;
  const [w, h] = css.split("/").map(Number);
  return h / w >= 1.5;
}
function toggleGalleryExpand(ev) {
  if (ev) ev.stopPropagation();
  const g = $("#gallery");
  if (!g || !g.classList.contains("gallery-long")) return;
  const expanded = !g.classList.contains("is-expanded");
  g.classList.toggle("is-expanded", expanded);
  const btn = $("#gallery-expand");
  if (btn) btn.innerHTML = expanded ? `${ico("minimize")}<span>收起</span>` : `${ico("expand")}<span>展开</span>`;
  if (!expanded) {
    const vp = $("#gallery-viewport");
    if (vp) vp.scrollIntoView({ block: "nearest" });
  }
}
function galleryHtml(t, items) {
  const tall = isTallGallery(t);
  const css = tall ? "9 / 16" : ratioToCss(t.ratio);
  const multi = items.length > 1;
  // 详情页点进来直接就是展开的大图（看第一张），不再先显示拼图封面让用户再点一次「展开」。
  // 之前用过的封面拼图仍保留函数与结构，但默认不渲染；点开大图后可用底部缩略图 / 左右箭头切换。
  // 长图类模板左侧固定 9:16 比例，带「展开」按钮，点开可查看完整长图；桌面端左侧列在展开时不再吸顶。
  return `<div class="gallery${css ? "" : " gallery-auto"} is-open${tall ? " gallery-long" : ""}" id="gallery"${css ? ` style="--ratio:${css}"` : ""}>
    <div class="gallery-viewer" id="gallery-viewer">
      <div class="gallery-viewport" id="gallery-viewport" tabindex="0" role="group" aria-label="模板图片预览，可左右滑动或使用方向键切换"
        onkeydown="if(event.key==='ArrowLeft'){stepGallery(-1);event.preventDefault()}else if(event.key==='ArrowRight'){stepGallery(1);event.preventDefault()}else if(event.key==='Escape'){if(document.querySelector('#gallery.is-expanded'))toggleGalleryExpand();else closeCoverView();event.preventDefault()}">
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
        ${
          tall
            ? `<button type="button" class="gallery-expand" id="gallery-expand" onclick="toggleGalleryExpand(event)" aria-label="展开查看完整长图">${ico("expand")}<span>展开</span></button>`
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
  // 点开后封面拼图直接收起，只展示展开的大图，不再和封面挤在一起
  const gallery = $("#gallery");
  if (gallery) gallery.classList.add("is-open");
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
  const gallery = $("#gallery");
  if (gallery) gallery.classList.remove("is-open");
}
// 详情页「长图预览」：把这一组竖版图按顺序拼成一条可上下滚动的长图（模拟最终详情页的阅读效果）。
// 仅当模板是长图类（详情页/海报分类，或比例为 9:16 之类竖版且条目 ≥ 2 张）时展示，避免把主图拼成长图。
function isLongDetail(t, items) {
  const imgs = (items || []).filter((it) => it && it.image);
  if (imgs.length < 2) return false;
  const css = ratioToCss(tplRatio(t));
  const ratio = css ? css.split("/").map(Number) : [];
  const tall = ratio.length === 2 ? ratio[1] > ratio[0] : t.cat === "detail";
  if (!tall) return false;
  if (t.cat === "detail" || t.cat === "poster") return true;
  return !!ratio.length && ratio[1] / ratio[0] >= 1.5;
}
function longPreviewHtml(t, items) {
  if (!isLongDetail(t, items)) return "";
  const css = ratioToCss(tplRatio(t)) || "9 / 16";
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

/* ---------------- 目标平台：复制提示词时按平台要求改写 ---------------- */

const PLATFORM_ASPECTS = ["1:1", "3:4", "4:3", "9:16", "16:9", "2:3", "3:2", "4:5", "5:4"];
function platformList() {
  const list = state.catalog && Array.isArray(state.catalog.platforms) ? state.catalog.platforms : [];
  return list.filter((p) => p && p.id != null && p.name);
}
function currentPlatform() {
  const id = String(state.platformId || "");
  if (!id) return null;
  return platformList().find((p) => String(p.id) === id) || null;
}
// 只替换原提示词里的画幅比例与像素尺寸写法，不改模板内容与结构
function replacePromptSpecs(text, p) {
  let out = String(text || "");
  if (!out || !p) return out;
  const ratio = normalizeRatio(p.ratio);
  if (ratio) {
    out = out.replace(/(?<![\d.])(\d{1,2})\s*[:：比／/]\s*(\d{1,2})(?![\d.])/g, (m, a, b) => {
      const key = `${Number(a)}:${Number(b)}`;
      return PLATFORM_ASPECTS.includes(key) ? ratio : m;
    });
    // 比例换了之后，同步「竖版 / 横版 / 竖图 / 横图」这类方向词，避免出现「1:1 竖版」的矛盾写法
    const [rw, rh] = ratio.split(":").map(Number);
    if (rw && rh) {
      const orient = rw === rh ? "sq" : rh > rw ? "v" : "h";
      out = out
        .replace(/竖版|横版/g, () => (orient === "sq" ? "正方形" : orient === "v" ? "竖版" : "横版"))
        .replace(/竖图|横图/g, () => (orient === "sq" ? "方图" : orient === "v" ? "竖图" : "横图"));
    }
  }
  // 图片文字语言：仅当平台明确为单一语言时才替换原提示词里的「中文文案 / 中文字体」等写法；
  // 像 Shopee 这种「站点语言或英文」的多语言平台只靠上方语言要求约束，不做盲目替换
  const langRaw = String(p.language || "");
  const targetLang = /英文|english/i.test(langRaw) && !/中文/.test(langRaw) ? "英文" : /中文/.test(langRaw) && !/英文|english/i.test(langRaw) ? "中文" : "";
  if (targetLang && targetLang !== "中文") {
    out = out.replace(/中文(?=文案|文字|字体|标题|副标题|排版|内容|信息|说明|卖点|标签|注释|书法)/g, targetLang);
    out = out.replace(/汉字|简体中文|中文字符/g, targetLang);
  }
  const size = String(p.size || "").trim().replace(/\s*[xX*]\s*/g, "×").replace(/\s+/g, "");
  if (/^\d{2,5}×\d{2,5}$/.test(size)) {
    out = out.replace(/(?<![\d.])(\d{3,5})\s*[×xX*]\s*(\d{3,5})(?![\d.])/g, (m, a, b) => {
      // 只替换真实像素尺寸（两边 ≥ 200），避免误伤「3×2 网格」这类写法
      return Number(a) >= 200 && Number(b) >= 200 ? size : m;
    });
  }
  return out;
}
// 平台要求块 + 改写后的原提示词；原版（未选平台）直接返回原文
function platformPrompt(text, p) {
  if (!text) return text == null ? "" : text;
  if (!p) return text;
  const body = replacePromptSpecs(text, p);
  const lines = [`【目标平台要求 · ${p.name}】`];
  if (p.ratio) lines.push(`画幅比例：${normalizeRatio(p.ratio) || p.ratio}`);
  if (p.size) lines.push(`输出尺寸：${/px|像素/i.test(p.size) ? p.size : p.size + " px"}`);
  if (p.language) lines.push(`图片文字语言：${p.language}`);
  const reqs = String(p.requirements || "")
    .split(/\r?\n/)
    .map((x) => x.trim())
    .filter(Boolean);
  if (reqs.length) {
    lines.push("合规要求：");
    reqs.forEach((r, i) => lines.push(`${i + 1}. ${r}`));
  }
  lines.push("（以上平台要求优先于下方原模板；原提示词中的尺寸、比例、文字语言与合规描述若与上文冲突，一律按上文执行。）");
  return `${lines.join("\n")}\n\n${body}`;
}
function platformIconSrc(u) {
  const s = String(u || "").trim();
  if (!s) return "";
  return s.startsWith("/api/media/") ? mediaUrl(s) : s;
}
// 常见平台使用各品牌官方 Logo（取自平台官网 / 官方应用图标，团队自制的字形仅作兜底）
const PLATFORM_LOGO_SRC = {
  amazon: "/assets/platforms/logo-amazon.svg",
  shopee: "/assets/platforms/logo-shopee.png",
  taobao: "/assets/platforms/logo-taobao.png",
  tmall: "/assets/platforms/logo-tmall.png",
  xiaohongshu: "/assets/platforms/logo-xiaohongshu.png",
  douyin: "/assets/platforms/logo-douyin.png",
};
function platformBrandKey(p) {
  const name = String((p && p.name) || "").trim().toLowerCase();
  if (!name) return "";
  if (name.includes("抖音") || name.includes("douyin") || name.includes("tiktok")) return "douyin";
  if (name.includes("小红书") || name.includes("xiaohongshu") || name.includes("xhs")) return "xiaohongshu";
  if (name.includes("天猫") || name.includes("tmall")) return "tmall";
  if (name.includes("淘宝") || name.includes("taobao")) return "taobao";
  if (name.includes("shopee") || name.includes("虾皮")) return "shopee";
  if (name.includes("amazon") || name.includes("亚马逊")) return "amazon";
  return "";
}
function platformBarHtml() {
  const list = platformList();
  if (!list.length) return "";
  const pid = String(state.platformId || "") && list.some((p) => String(p.id) === String(state.platformId)) ? String(state.platformId) : "";
  const cur = pid ? list.find((p) => String(p.id) === pid) : null;
  const chip = (val, label, iconHtml = "", color = "", brand = "") => {
    const pf = /^#[0-9a-fA-F]{6}$/.test(String(color || "")) ? String(color) : "";
    const cls = `pbar-chip${pid === val ? " on" : ""}${brand ? ` has-brand pf-${brand}` : pf ? " has-pf" : ""}`;
    const style = !brand && pf ? ` style="--pf:${esc(pf)}"` : "";
    return `<button type="button" class="${cls}"${style} aria-pressed="${pid === val ? "true" : "false"}" onclick="setDetailPlatform('${esc(val)}')">${iconHtml}<span>${esc(label)}</span></button>`;
  };
  // 平台图标：常见平台直接展示官方 Logo；自定义平台沿用后台上传的图标或首字母
  const pfIcon = (p) => {
    const brand = platformBrandKey(p);
    const src = (brand && PLATFORM_LOGO_SRC[brand]) || platformIconSrc(p.icon);
    if (src) {
      const cls = brand && PLATFORM_LOGO_SRC[brand] ? "pbar-logo" : "pbar-ico";
      return `<span class="pbar-ico-tile"><img class="${cls}" src="${esc(src)}" alt="" loading="lazy" draggable="false"></span>`;
    }
    return `<span class="pbar-ico-tile pbar-ico-letter">${esc((p.name || "?").slice(0, 1))}</span>`;
  };
  const spec = cur
    ? [cur.ratio ? `比例 ${cur.ratio}` : "", cur.size ? `尺寸 ${cur.size}` : "", cur.language ? `文字 ${cur.language}` : ""]
        .filter(Boolean)
        .join(" · ")
    : "";
  return `<div class="platform-bar-head"><span class="platform-bar-title">${ico("target")}目标平台</span><span class="platform-bar-note">${
    cur ? `已按 ${esc(cur.name)} 要求改写下方提示词` : "默认原版，复制原提示词"
  }</span></div>
    <div class="platform-chips" role="group" aria-label="选择目标平台">${chip("", "原版", ico("image"))}${list.map((p) => chip(String(p.id), p.name, pfIcon(p), p.color, platformBrandKey(p))).join("")}</div>
    ${spec ? `<p class="platform-spec">${esc(spec)} · 平台合规要求已写入提示词</p>` : ""}`;
}
function setDetailPlatform(id) {
  const list = platformList();
  state.platformId = id && list.some((p) => String(p.id) === String(id)) ? String(id) : "";
  try {
    localStorage.setItem("lunasol_platform_v1", state.platformId);
  } catch {}
  const bar = $("#platform-bar");
  if (bar) bar.innerHTML = platformBarHtml();
  renderPromptStage(Number(state.detailIndex) || 0, false);
}

// 所有模板统一的默认使用技巧（不再由每条模板单独维护）
function defaultUsageTipsHtml(t, idx) {
  const tips = [
    ["先上传自己的产品图", esc("在 AI 生图平台，先上传自己的产品图（白底图或实物图），再搭配提示词使用。")],
    ["先用替换器换信息", `使用提示词前，先用<a class="prompt-tip-link" href="/replace?tpl=${t.id}&i=${idx}">替换器</a>把提示词里的产品信息换成自己的，再粘贴到 AI 工具。`],
    ["选对目标平台", esc("先在页面上方选择「目标平台」，比例、尺寸与合规要求会自动写入提示词。")],
    ["生成后逐项核对", esc("核对产品结构、包装文字、品牌名、价格和表述，确认无误再下载使用。")],
  ];
  return `<div class="info-card usage-card">
      <h4>使用技巧</h4>
      <ol class="usage-list">${tips.map(([h, p]) => `<li><strong>${esc(h)}</strong>：${p}</li>`).join("")}</ol>
    </div>`;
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
      <div class="lock-body"><h3>解锁整组提示词</h3><p>解锁后可查看每张图对应的中英文提示词与使用技巧，永久有效。</p></div>
      <div class="lock-price"><strong>${t.points}</strong><span>积分</span></div>
    </div>
    <div class="lock-actions">
      <button class="btn btn-primary btn-lg" onclick="unlock(${t.id})">${u ? `${ico("unlock")} 用积分解锁` : `${ico("user")} 登录后解锁`}</button>
      <a class="btn btn-ghost btn-lg" href="/pricing">${foreverPriceLabel() ? `${esc(foreverPriceLabel())}永久订阅` : "永久订阅"}</a>
    </div>
    <p class="muted small">${
      u ? `当前积分 ${u.points}${u.forever ? " · 永久会员" : ""}，解锁后永久可见` : "登录后即可用积分或开通永久订阅解锁"
    }</p>
    ${designerContactHtml()}`;
}
  const pf = currentPlatform();
  const pfBadge = pf ? ` <span class="platform-badge">${esc(pf.name)}${esc(LS_I18N && LS_I18N.lang === "en" ? " version" : "版")}</span>` : "";
  const zhText = platformPrompt(cur.promptZh || "", pf);
  const enText = platformPrompt(cur.promptEn || "", pf);
  return `${head}
    <section class="prompt-block">
      <div class="prompt-head"><h3>中文提示词${pfBadge}</h3><button class="btn btn-dark btn-sm" onclick="copyText('zh', this)">${ico("copy")} 一键复制</button></div>
      <div class="prompt">${esc(zhText)}</div>
    </section>
    <section class="prompt-block">
      <div class="prompt-head"><h3>英文提示词${pf && cur.promptEn ? pfBadge : ""}</h3><button class="btn btn-ghost btn-sm" onclick="copyText('en', this)">${ico("copy")} 复制英文</button></div>
      <div class="prompt">${cur.promptEn ? esc(enText) : '<span class="muted">暂无英文提示词</span>'}</div>
    </section>
    ${defaultUsageTipsHtml(t, idx)}
    ${designerContactHtml()}`;
}

// 模板详情页底部：需要源文件 / 提示词问题 / 定制可联系设计师（二维码默认收起，点击才展开）
function designerContactHtml() {
  return `<div class="designer-cta">
      <p class="designer-cta-line">${ico("user")}<span>需要源文件、提示词技术问题或定制设计？<button type="button" class="designer-cta-btn" aria-expanded="false" onclick="toggleDesignerQr(this)">联系设计师 Luna</button></span></p>
      <div class="designer-qr" hidden>
        <img src="/assets/designer-wechat.jpg" alt="设计师 Luna 的微信二维码" width="461" height="461" loading="lazy" decoding="async">
        <p><strong>微信扫码添加设计师 Luna</strong><br>备注「模板」优先通过，可咨询源文件、提示词问题与定制需求。</p>
      </div>
    </div>`;
}
function toggleDesignerQr(btn) {
  const cta = btn.closest(".designer-cta");
  const box = cta && cta.querySelector(".designer-qr");
  if (!box) return;
  const open = box.hasAttribute("hidden");
  if (open) {
    box.removeAttribute("hidden");
    btn.textContent = "收起";
    btn.setAttribute("aria-expanded", "true");
  } else {
    box.setAttribute("hidden", "");
    btn.textContent = "联系设计师 Luna";
    btn.setAttribute("aria-expanded", "false");
  }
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
    $("#app").innerHTML = errorCard("模板不存在", e.message, '<a class="btn btn-ghost" href="/">返回首页</a>');
    return;
  }
  if (seq !== state.routeSeq) return;
  state.detail = t;
  state.detailIndex = 0;
  setTitle(t.title);
  const items = detailItems(t);
  const un = !t.locked;
  const catLink = catHref(t.cat);
  const tallGallery = isTallGallery(t);
  const statsHtml = `<div class="detail-media-meta">
      <div><strong>${items.length} 条</strong><span>整组提示词</span></div>
      <div><strong>${esc(tallGallery ? "9:16" : tplRatioLabel(t))}</strong><span>${tallGallery || t.ratio ? "展示比例" : "保留原比例"}</span></div>
      <div><strong>全模型</strong><span>适配 AI 工具</span></div>
    </div>`;
  $("#app").innerHTML = `
  <nav class="breadcrumb">
    <a href="/">首页</a>${ico("chev")}
    <a href="/category?id=all">模板</a>${ico("chev")}
    <a href="${catLink}">${esc(t.catName)}</a>${ico("chev")}
    <span>${esc(t.title)}</span>
  </nav>
  <div class="detail">
    <div class="detail-media">
      ${galleryHtml(t, items)}
      ${statsHtml}
      ${longPreviewHtml(t, items)}
    </div>
    <div class="detail-main">
      <div class="detail-head">
        <div class="detail-tags">
          <a class="tag" href="${catLink}">${esc(t.catName)}</a>
          ${un ? '<span class="tag tag-success">已解锁</span>' : '<span class="tag tag-warm">未解锁</span>'}
        </div>
        <div class="detail-actions">
          <button type="button" id="dl-ref-btn" class="btn btn-ghost dl-ref-btn${un ? "" : " is-locked"}" onclick="downloadRef(${t.id}, this)" aria-label="下载参考图" title="${un ? "下载当前这张参考图" : "解锁后可下载参考图"}">${ico(un ? "download" : "lock")}<span>下载参考图</span></button>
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
          ? `共 ${items.length} 个提示词：点击缩略图或左右切换查看每张图，提示词会同步切换。`
          : `共 ${items.length} 张图，点击缩略图或左右切换逐张预览；提示词需解锁查看。`
      }</p>
      ${un ? `<div class="platform-bar" id="platform-bar">${platformBarHtml()}</div>` : ""}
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
  const pf = currentPlatform();
  const raw = lang === "zh" ? cur.promptZh : cur.promptEn;
  const text = platformPrompt(raw, pf);
  if (!text) return toast("暂无可复制内容", "warn");
  const done = () => {
    toast(pf ? `已复制 · ${pf.name}${LS_I18N && LS_I18N.lang === "en" ? " version" : " 版"}提示词` : "已复制到剪贴板", "ok");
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
// 下载参考图：只对已解锁模板开放，下载当前查看的那一张（多条目时与左侧大图和提示词同步）
const REF_NAME_BAD = /[\\/:*?"<>|\u0000-\u001f]/g;
function refFileName(t, it, idx, total, ext) {
  const clean = (v) => String(v || "").replace(REF_NAME_BAD, " ").replace(/\s+/g, " ").trim().slice(0, 48);
  const title = clean(t && t.title) || "LunaSol模板";
  if (total <= 1) return `${title}-参考图.${ext}`;
  const no = String(idx + 1).padStart(2, "0");
  const sub = clean(it && it.title);
  return `${title}-${no}${sub ? "-" + sub : ""}.${ext}`;
}
async function downloadRef(id, btn) {
  const t = state.detail && state.detail.id === id ? state.detail : state.catalog.templates.find((x) => x.id === id);
  if (!t) return;
  if (t.locked) {
    toast("解锁后才能下载参考图", "warn");
    const stage = $("#prompt-stage");
    if (stage) stage.scrollIntoView({ behavior: "smooth", block: "center" });
    return;
  }
  const items = detailItems(t);
  const idx = Math.max(0, Math.min(items.length - 1, Number(state.detailIndex) || 0));
  const it = items[idx] || {};
  const raw = String(it.image || t.cover || "").trim();
  if (!raw) return toast("这套模板暂无可下载的参考图", "warn");
  const extM = /\.(jpe?g|png|webp|gif|avif)(?:[?#]|$)/i.exec(raw);
  const ext = extM ? extM[1].toLowerCase().replace("jpeg", "jpg") : "jpg";
  const name = refFileName(t, it, idx, items.length, ext);
  const base = mediaUrl(raw);
  // 加 dl=1 走独立缓存键，避开历史已写入边缘缓存、缺少跨域头的旧响应
  const src = base + (base.includes("?") ? "&" : "?") + "dl=1";
  const b = btn || $("#dl-ref-btn");
  const old = b ? b.innerHTML : "";
  if (b) {
    b.disabled = true;
    b.innerHTML = `${ico("download")}<span>下载中…</span>`;
  }
  try {
    const res = await fetch(src, { mode: "cors", credentials: "omit" });
    if (!res.ok) throw new Error("HTTP " + res.status);
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = name;
    a.rel = "noopener";
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 15000);
    toast("参考图已开始下载", "ok");
  } catch (e) {
    window.open(base, "_blank", "noopener");
    toast("图片已在新窗口打开，请长按或右键保存", "info");
  } finally {
    if (b) {
      b.disabled = false;
      b.innerHTML = old;
    }
  }
}
async function fav(id) {
  if (!state.user) return goLogin("/template?id=" + encodeURIComponent(id));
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
    if (currentRoute().head !== "template") route();
  } catch (e) {
    if (e.status === 401) return goLogin("/template?id=" + encodeURIComponent(id));
    toast(e.message, "err");
  }
}
async function unlock(id) {
  if (!state.user) return goLogin("/template?id=" + encodeURIComponent(id));
  try {
    const r = await api("/api/templates/" + id + "/unlock", { method: "POST" });
    state.user = r.user;
    const item = state.catalog.templates.find((x) => x.id === id);
    if (item && !r.already) item.unlocks++;
    authbar();
    toast(r.already ? "已解锁" : "解锁成功", "ok");
    detail(id);
  } catch (e) {
    if (e.status === 401) return goLogin("/template?id=" + encodeURIComponent(id));
    if (e.status === 402) {
      const d = (e.data && e.data.code === "INSUFFICIENT_POINTS" && e.data) || null;
      toast(d && d.shortfall > 0 ? `积分不足，还差 ${d.shortfall} 积分，请先购买积分包` : "积分不足，请先购买积分包", "warn");
      return navigate("/pricing");
    }
    toast(e.message, "err");
  }
}
const PENDING_BUY_KEY = "lunasol_pending_buy_v1";
function readPendingBuy(planId) {
  try {
    const p = JSON.parse(localStorage.getItem(PENDING_BUY_KEY) || "null");
    if (!p || p.planId !== planId || !p.orderId) return "";
    if (Date.now() - Number(p.ts || 0) > 30 * 60 * 1000) return "";
    return String(p.orderId);
  } catch {
    return "";
  }
}
function savePendingBuy(planId, orderId) {
  try {
    if (orderId) localStorage.setItem(PENDING_BUY_KEY, JSON.stringify({ planId, orderId, ts: Date.now() }));
    else localStorage.removeItem(PENDING_BUY_KEY);
  } catch {
    /* 忽略隐私模式写入失败 */
  }
}
async function buy(pid, btn) {
  if (!state.user) return goLogin("/pricing");
  if (btn && btn.dataset.busy === "1") return;
  const channel = /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent) ? "wap" : "page";
  const plan = (state.catalog.plans || []).find((p) => p.id === pid) || {};
  const isOpcpay = plan.provider === "opcpay";
  const resume = isOpcpay ? readPendingBuy(pid) : "";
  // 下单要等服务端调用一人付生成付款入口，期间按钮给明确反馈，避免以为没点上
  if (btn) {
    btn.dataset.busy = "1";
    btn.dataset.label = btn.innerHTML;
    btn.disabled = true;
    btn.innerHTML = `<span class="spinner spinner-btn"></span> 正在生成付款入口…`;
  }
  const restoreBtn = () => {
    if (!btn) return;
    btn.dataset.busy = "";
    btn.disabled = false;
    if (btn.dataset.label) btn.innerHTML = btn.dataset.label;
  };
  try {
    const body = isOpcpay ? { planId: pid, ...(resume ? { orderId: resume } : {}) } : { planId: pid, channel };
    const r = await api("/api/orders", { method: "POST", body });
    if (r.alreadyPaid) {
      restoreBtn();
      savePendingBuy(pid, "");
      toast("订单已支付，请刷新查看", "ok");
      return route();
    }
    if (isOpcpay) {
      // 支付宝入口是 alipays:// 深链：异步回调里直接跳转会被浏览器拦掉，统一进付款页
      // （站内展示二维码 + 用户点击「打开支付宝付款」按钮，点击属于用户手势才能唤起 App）
      if (r.orderId) {
        savePendingBuy(pid, r.orderId);
        // 下单响应已带完整订单字段和付款入口：先放到内存，付款页直接渲染，不再等一次网络往返
        state.payOrder = {
          id: r.orderId,
          name: r.name || plan.name || "",
          price: r.price != null ? r.price : plan.price,
          points: r.points != null ? r.points : plan.points || 0,
          forever: r.forever != null ? !!r.forever : !!plan.forever,
          status: "pending",
          paid: false,
          time: r.time || "",
          provider: "opcpay",
          channel: r.channel || plan.channel || "",
          txStatus: r.txStatus || "",
          txCheckedAt: "",
          payUrl: r.payUrl || "",
          qr: r.qr || "",
          expireTime: r.expireTime || "",
        };
        state.payPrefetch = r.orderId;
        restoreBtn();
        return navigate("/pay?order=" + encodeURIComponent(r.orderId));
      }
      restoreBtn();
      toast("订单已创建，请到个人中心查看", "info");
      return;
    }
    restoreBtn();
    toast("正在跳转支付宝…", "info");
    if (r.payUrl) location.href = r.payUrl;
  } catch (e) {
    restoreBtn();
    if (e.status === 401) return goLogin("/pricing");
    // 一人付购买入口超时/未知：保留原订单号，下次点击用同一编号与参数重试（不重新开单）
    if (isOpcpay && e.data && e.data.orderId) savePendingBuy(pid, e.data.orderId);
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
  const target = safeNext(next) || "/me";
  navigate(target);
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
  const resetHref = `/reset-password${state.loginNext ? `?next=${encodeURIComponent(state.loginNext)}` : ""}`;
  const registerHref = `/register${state.loginNext ? `?next=${encodeURIComponent(state.loginNext)}` : ""}`;
  const emailVal = esc(state.lastEmail || "");
  $("#app").innerHTML = `
  <div class="auth-wrap">
    <div class="auth-card">
      <div class="auth-side">
        <div class="auth-brand"><img class="logo-mark" src="/logo.png?v=2" alt="" width="42" height="40"><span>Luna<b>Sol</b></span></div>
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
        <p class="auth-consent">登录即表示你已阅读并同意 <a href="/terms">《用户协议》</a>、<a href="/privacy">《隐私政策》</a> 与 <a href="/refund">《退款说明》</a></p>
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
    const next = state.loginNext || "/me";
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
    const next = state.loginNext || "/me";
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
    ? "/me"
    : state.resetNext
      ? `/login?next=${encodeURIComponent(state.resetNext)}`
      : "/login";
  const registerHref = `/register${state.resetNext ? `?next=${encodeURIComponent(state.resetNext)}` : ""}`;
  $("#app").innerHTML = `
  <div class="auth-wrap">
    <div class="auth-card">
      <div class="auth-side">
        <div class="auth-brand"><img class="logo-mark" src="/logo.png?v=2" alt="" width="42" height="40"><span>Luna<b>Sol</b></span></div>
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
    const next = state.resetNext || "/me";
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
  const toLoginHref = `/login${state.registerNext ? `?next=${encodeURIComponent(state.registerNext)}` : ""}`;
  const emailVal = esc(state.lastEmail || "");
  const refVal = esc(savedRefCode());
  $("#app").innerHTML = `
  <div class="auth-wrap">
    <div class="auth-card">
      <div class="auth-side">
        <div class="auth-brand"><img class="logo-mark" src="/logo.png?v=2" alt="" width="42" height="40"><span>Luna<b>Sol</b></span></div>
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
          <label class="field"><span>邀请码 <small class="field-hint">选填 · 填写后账号永久归属邀请人</small></span>
            <div class="input-wrap">${ico("share")}<input id="reg-ref" maxlength="12" autocomplete="off" placeholder="6 位邀请码，没有可留空" value="${refVal}" oninput="checkRegRef(this)"></div>
            <small class="field-hint reg-ref-tip" id="reg-ref-tip">${refVal ? "已从邀请链接自动填入，如非本人邀请可清空" : "填写邀请码后，每笔付费订单都会为邀请人带来返佣；没有邀请人可留空"}</small>
          </label>
          <label class="auth-consent consent-check"><input id="reg-consent" type="checkbox"><span>我已阅读并同意 <a href="/terms" target="_blank" rel="noopener">《用户协议》</a>、<a href="/privacy" target="_blank" rel="noopener">《隐私政策》</a>、<a href="/refund" target="_blank" rel="noopener">《退款说明》</a>，并单独同意《隐私政策》中关于个人信息跨境存储与处理的说明。</span></label>
          <button id="reg-btn" class="btn btn-primary btn-lg btn-block" type="submit">注册并登录</button>
        </form>
        <p class="auth-note">${ico("shield")} 密码加密保存，注册后可使用邮箱密码登录</p>
        <p class="auth-switch">已有账号？<a href="${toLoginHref}">返回登录</a></p>
      </div>
    </div>
  </div>`;
}
async function doRegister(e) {
  e.preventDefault();
  const agree = $("#reg-consent");
  if (!agree || !agree.checked) {
    toast("请先阅读并勾选同意《用户协议》《隐私政策》及个人信息出境单独同意", "warn");
    return false;
  }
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
  const refRaw = (($("#reg-ref") && $("#reg-ref").value) || "").trim().toUpperCase();
  if (refRaw && !/^[A-Z0-9]{4,12}$/.test(refRaw)) {
    toast("邀请码格式不正确，请核对后重试（没有可留空）", "err");
    return false;
  }
  const btn = $("#reg-btn");
  if (btn) {
    btn.disabled = true;
    btn.textContent = "注册中…";
  }
  try {
    const r = await api("/api/auth/register", { method: "POST", body: { email, code, password: p1, ref: refRaw } });
    clearSavedRef();
    const next = state.registerNext || "/me";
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
/* ---------------- 共创计划邀请码（注册时带入） ---------------- */
const REF_KEY = "lunasol_ref_v1";
const REF_TTL_MS = 60 * 86400000;
// 从任意入口（?ref=CODE、/register?ref=CODE 或 /E86XMP 短链）捕获邀请码，本地保留 60 天，注册时自动预填
// 邀请码字符集与后端一致：A-Z 去掉 I/L/O 加 2-9，共 6 位
const INVITE_PATH_RE = /^[A-HJ-NP-Z2-9]{6}$/;
// 小写路径若命中这些名字属于正常入口/目录，不当作邀请码
const INVITE_PATH_RESERVED = new Set([...ROUTE_HEADS, "assets", "server", "scripts", "templates"]);
function pathInviteCode() {
  const raw = (location.pathname || "").replace(/^\/+|\/+$/g, "");
  if (!raw || raw.includes("/") || raw.includes(".")) return "";
  const up = raw.toUpperCase();
  if (!INVITE_PATH_RE.test(up)) return "";
  if (raw !== up && INVITE_PATH_RESERVED.has(raw)) return "";
  return up;
}
function captureRefFromUrl() {
  try {
    let ref = new URLSearchParams(location.search).get("ref") || "";
    let fromPath = false;
    if (!ref) {
      const pcode = pathInviteCode();
      if (pcode) {
        ref = pcode;
        fromPath = true;
      }
    }
    ref = String(ref).trim().toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 12);
    if (ref.length >= 4) localStorage.setItem(REF_KEY, JSON.stringify({ code: ref, ts: Date.now() }));
    // 短链 /E86XMP 识别后把地址栏还原成首页，避免刷新重复触发 404 与地址残留
    if (fromPath) history.replaceState(null, "", "/" + (location.search || ""));
  } catch {
    /* 隐私模式等写入失败忽略 */
  }
}
function savedRefCode() {
  try {
    const o = JSON.parse(localStorage.getItem(REF_KEY) || "null");
    if (o && o.code && Date.now() - Number(o.ts || 0) < REF_TTL_MS) return String(o.code);
    if (o && o.code) localStorage.removeItem(REF_KEY);
  } catch {
    /* 忽略 */
  }
  return "";
}
function clearSavedRef() {
  try {
    localStorage.removeItem(REF_KEY);
  } catch {
    /* 忽略 */
  }
}
let refCheckTimer = null;
function checkRegRef(inp) {
  const tip = $("#reg-ref-tip");
  const raw = String((inp && inp.value) || "").trim().toUpperCase();
  if (inp && inp.value !== raw) inp.value = raw;
  if (!raw) {
    clearSavedRef();
    if (tip) tip.textContent = "填写邀请码后，每笔付费订单都会为邀请人带来返佣；没有邀请人可留空";
    return;
  }
  if (!/^[A-Z0-9]{4,12}$/.test(raw)) {
    if (tip) tip.textContent = "邀请码格式不正确，请核对后重试";
    return;
  }
  clearTimeout(refCheckTimer);
  if (tip) tip.textContent = "正在核对邀请码…";
  refCheckTimer = setTimeout(async () => {
    try {
      const r = await api("/api/advocate/code?code=" + encodeURIComponent(raw));
      const t = $("#reg-ref-tip");
      if (t) t.textContent = r.valid ? "邀请码有效，注册后将永久绑定为你的邀请人" : "邀请码无效或已停用，请核对后重试（没有可留空）";
    } catch {
      const t = $("#reg-ref-tip");
      if (t) t.textContent = "暂时无法核对邀请码，稍后会自动重试";
    }
  }, 350);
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
  navigate("/");
}

/* ---------------- 个人中心 ---------------- */

// 「已解锁」默认只展示第一行，避免解锁很多后把收藏与订单挤到很下面
function meUnlockedPreviewCount() {
  return window.matchMedia("(max-width: 760px)").matches ? 2 : 4;
}
function meUnlockedSectionHtml(unlockedTs, open) {
  const total = unlockedTs.length;
  const preview = meUnlockedPreviewCount();
  const foldable = total > preview;
  const shown = foldable && !open ? unlockedTs.slice(0, preview) : unlockedTs;
  const sub = foldable
    ? `${total} 个模板 · ${open ? "已全部展开" : `当前显示前 ${preview} 个`}`
    : `${total} 个模板`;
  return `<section class="section" id="me-unlocked">
    <div class="section-head">
      <div><h2>已解锁</h2><p>${sub}</p></div>
      ${
        foldable
          ? `<button class="btn btn-ghost btn-sm me-fold-btn${open ? " open" : ""}" type="button" onclick="toggleMeUnlocked()" aria-expanded="${open}">${
              open ? "收起" : `展开全部 ${total} 个`
            }${ico("chev")}</button>`
          : ""
      }
    </div>
    ${
      total
        ? `<div class="grid">${shown.map(card).join("")}</div>`
        : emptyState("box", "还没有解锁模板", "浏览模板库，用积分解锁喜欢的提示词", '<a class="btn btn-primary btn-sm" href="/category?id=all">去逛模板</a>')
    }
  </section>`;
}
function toggleMeUnlocked() {
  const sec = $("#me-unlocked");
  if (!sec) return;
  state.meUnlockedOpen = !state.meUnlockedOpen;
  const ts = state.catalog.templates.filter((t) => unlocked(t));
  const tpl = document.createElement("template");
  tpl.innerHTML = meUnlockedSectionHtml(ts, state.meUnlockedOpen);
  sec.replaceWith(tpl.content.firstElementChild);
  layoutMasonry();
  if (!state.meUnlockedOpen) $("#me-unlocked")?.scrollIntoView({ behavior: "smooth", block: "start" });
}

async function me(orderId) {
  const seq = ++state.routeSeq;
  setTitle("个人中心");
  state.meUnlockedOpen = false;
  stopOrderPoll();
  if (!state.user) return goLogin("/me");
  // 启动流程刚刚拉过（且含待支付订单刷新）就直接渲染，避免个人中心再等一次相同请求
  const freshBoot = !!(!orderId && state.meAt && Date.now() - state.meAt < 4000);
  if (!freshBoot) {
    $("#app").innerHTML = loadingBlock("加载个人中心…");
    try {
      const r = await api("/api/me?orders=refresh");
      state.user = r.user;
      state.meAt = Date.now();
    } catch (e) {
      if (seq !== state.routeSeq) return;
      if (e.status === 401 || !state.user) return goLogin("/me");
      toast(e.message, "err");
    }
  }
  if (seq !== state.routeSeq) return;
  authbar();
  const u = state.user;
  if (!u) return goLogin("/me");
  const ts = state.catalog.templates;
  const unlockedTs = ts.filter((t) => unlocked(t));
  const favTs = ts.filter((t) => (u.favs || []).includes(t.id));
  const orders = u.orders || [];
  const orderRows = orders
    .map(
      (o) =>
        `<tr><td class="mono" data-label="订单号">${esc(o.id)}</td><td data-label="商品">${esc(o.name)}</td><td data-label="金额">¥${esc(o.price)}</td><td data-label="状态">${statusBadge(
          o.status,
        )}</td><td class="muted" data-label="时间">${esc(o.time)}</td></tr>`,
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
          ${u.advocate ? advBadgeHtml(u.advocate) : ""}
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
      <a class="btn btn-primary" href="/pricing">${u.forever ? "查看方案" : "充值 / 订阅"}</a>
      <a class="btn btn-ghost" href="/account">${ico("user")} 账户信息</a>
      <a class="btn btn-ghost" href="/advocate">${ico("coins")} 共创计划</a>
      <button class="btn btn-ghost" onclick="logout()">${ico("logout")} 退出登录</button>
    </div>
  </div>
  ${orderId ? `<p class="notice" id="order-status">正在确认订单 ${esc(orderId)} 的支付结果…</p>` : ""}
  ${meUnlockedSectionHtml(unlockedTs, state.meUnlockedOpen)}
  <section class="section">
    <div class="section-head"><div><h2>我的收藏</h2><p>${favTs.length} 个模板</p></div></div>
    ${
      favTs.length
        ? `<div class="grid">${favTs.map(card).join("")}</div>`
        : emptyState("heart", "还没有收藏", "在模板详情页点击收藏，方便下次快速找到", '<a class="btn btn-ghost btn-sm" href="/category?id=all">发现模板</a>')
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
  layoutMasonry();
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
  stopOrderPoll();
  if (!state.user) return goLogin("/account");
  $("#app").innerHTML = loadingBlock("加载账户信息…");
  try {
    const r = await api("/api/me");
    state.user = r.user;
  } catch (e) {
    if (seq !== state.routeSeq) return;
    if (e.status === 401 || !state.user) return goLogin("/account");
    toast(e.message, "err");
  }
  if (seq !== state.routeSeq) return;
  authbar();
  const u = state.user;
  if (!u) return goLogin("/account");
  renderAccountPage(u);
}

function renderAccountPage(u) {
  const email = u.email || "";
  $("#app").innerHTML = `
  <section class="section account-section">
    <div class="section-head">
      <div><h2>账户信息</h2><p>头像、用户名与账号安全设置</p></div>
      <a class="btn btn-ghost btn-sm" href="/me">返回个人中心</a>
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
      <a class="btn ${u.hasPassword ? "btn-ghost" : "btn-primary"} btn-sm" href="/reset-password?next=%2Faccount">${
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

/* ---------------- 支付宝付款页（一人付） ---------------- */

function payPageHtml(o) {
  const back = `<a class="btn btn-ghost" href="/me">查看我的权益</a>`;
  if (o.status === "paid") {
    return `<section class="pay-card pay-done">
      <h1>付款已完成</h1>
      <p class="pay-price"><strong>${esc(o.name)}</strong></p>
      <p class="pay-sub">订单号 ${esc(o.id)} · ${esc(o.time || "")}</p>
      <div class="pay-actions">${back}</div>
    </section>`;
  }
  if (o.status === "refunded" || o.status === "closed") {
    return `<section class="pay-card">
      <h1>${o.status === "refunded" ? "订单已退款" : "订单已关闭"}</h1>
      <p class="pay-sub">订单号 ${esc(o.id)}，如有疑问请联系客服。</p>
      <div class="pay-actions"><a class="btn btn-primary" href="/pricing">返回定价</a>${back}</div>
    </section>`;
  }
  const qr = o.qr
    ? `<div class="pay-qr-box">
        <img class="pay-qr" src="${esc(o.qr)}" alt="支付宝付款二维码" width="232" height="232" referrerpolicy="no-referrer" draggable="false">
        <p class="pay-qr-tip">打开支付宝「扫一扫」完成付款</p>
      </div>`
    : "";
  const meta = o.points ? `到账 ${o.points} 积分` : o.forever ? "永久解锁全站提示词" : "";
  return `<section class="pay-card">
    <h1>${esc(o.name)}</h1>
    <p class="pay-price"><strong>¥${esc(String(o.price))}</strong>${meta ? ` <span class="pay-sub">${esc(meta)}</span>` : ""}</p>
    ${qr}
    <div class="pay-actions">
      ${
        o.payUrl
          ? `<a class="btn btn-primary btn-lg pay-open" href="${esc(o.payUrl)}" rel="noopener">${ico("alipay")} 用支付宝打开付款</a>`
          : ""
      }
      <button type="button" class="btn btn-ghost" onclick="payRefresh(this)">${ico("refresh")} 我已完成付款，刷新状态</button>
    </div>
    <p class="notice" id="order-status">${o.txStatus === "PENDING" ? "正在等待支付宝确认付款结果…" : "等待付款，支付完成后会自动刷新，请勿关闭页面…"}</p>
    <p class="pay-meta">${o.expireTime ? `付款入口有效期至 ${esc(o.expireTime)} · ` : ""}订单号 ${esc(o.id)} · <a href="/pricing">返回定价</a></p>
  </section>`;
}

async function payPage(orderId) {
  setTitle("支付宝付款");
  const seq = ++state.routeSeq;
  if (!state.user) return goLogin(orderId ? "/pay?order=" + encodeURIComponent(orderId) : "/pay");
  if (!orderId) return navigate("/pricing");
  // 刚从定价页下单：buy() 已拿到完整订单（含付款入口），立即渲染付款页，随后由轮询刷新状态
  if (state.payPrefetch === orderId && state.payOrder && state.payOrder.id === orderId) {
    const pre = state.payOrder;
    state.payPrefetch = "";
    document.title = "支付宝付款 · LunaSol";
    $("#app").innerHTML = `<div class="pay-wrap">${payPageHtml(pre)}</div>`;
    if (pre.status === "pending") startOrderPoll(orderId);
    return;
  }
  $("#app").innerHTML = `<div class="pay-wrap"><section class="pay-card"><p class="notice"><span class="spinner spinner-btn"></span> 正在读取订单…</p></section></div>`;
  try {
    const o = await api("/api/orders/" + encodeURIComponent(orderId));
    if (seq !== state.routeSeq) return;
    state.payOrder = o;
    document.title = o.status === "paid" ? "支付成功 · LunaSol" : "支付宝付款 · LunaSol";
    $("#app").innerHTML = `<div class="pay-wrap">${payPageHtml(o)}</div>`;
    if (o.status === "paid") {
      savePendingBuy("", "");
    } else if (o.status === "pending") {
      startOrderPoll(o.id);
    }
  } catch (e) {
    if (seq !== state.routeSeq) return;
    if (e.status === 401) return goLogin("/pay?order=" + encodeURIComponent(orderId));
    $("#app").innerHTML = `<div class="pay-wrap">${errorCard(
      e.status === 404 ? "订单不存在" : "暂时无法读取订单",
      e.message,
      '<a class="btn btn-primary" href="/pricing">返回定价</a>',
    )}</div>`;
  }
}

async function payRefresh(btn) {
  const id = state.payOrder && state.payOrder.id;
  if (!id) return;
  const before = state.user ? { points: Number(state.user.points) || 0, forever: !!state.user.forever } : null;
  const old = btn ? btn.innerHTML : "";
  if (btn) {
    btn.disabled = true;
    btn.innerHTML = `<span class="spinner"></span> 正在查询…`;
  }
  try {
    const o = await api("/api/orders/" + encodeURIComponent(id));
    state.payOrder = o;
    if (o.status === "paid") {
      stopOrderPoll();
      savePendingBuy("", "");
      const credited = await refreshUserAfterPaid(before, 6);
      toast(credited ? "支付成功，已到账" : "支付成功，权益同步中，请稍后刷新查看", credited ? "ok" : "info");
      return navigate("/me?order=" + encodeURIComponent(id));
    }
    const box = document.querySelector(".pay-wrap");
    if (box) box.innerHTML = payPageHtml(o);
    if (o.status === "pending") {
      toast(o.txStatus === "PENDING" ? "支付宝尚未确认到账，请稍候再试" : "暂未查询到付款，请完成付款后再刷新", "info");
      startOrderPoll(id);
    } else {
      stopOrderPoll();
    }
  } catch (e) {
    toast(e.message || "查询失败，请稍后重试", "err");
    if (btn) {
      btn.disabled = false;
      btn.innerHTML = old;
    }
  }
}

// 支付已确认后拉取最新权益：支付宝侧权益刚入账可能有秒级延迟，这里最多重试 10 次（约 15 秒），
// 直到积分余额或永久会员状态确实发生变化；返回是否已到账
async function refreshUserAfterPaid(before, tries = 10) {
  let credited = false;
  for (let i = 0; i < tries; i++) {
    try {
      const r = await api("/api/me");
      if (r && r.user) {
        state.user = r.user;
        authbar();
        const after = { points: Number(r.user.points) || 0, forever: !!r.user.forever };
        credited = !before || after.forever !== before.forever || after.points > before.points;
        if (credited) return true;
      }
    } catch {
      /* 网络抖动：稍后重试 */
    }
    if (i < tries - 1) await new Promise((res) => setTimeout(res, 1500));
  }
  return credited;
}

function stopOrderPoll() {
  // pollTimer 现在是 setTimeout 句柄；两个都清一遍，兼容历史调用
  clearTimeout(state.pollTimer);
  clearInterval(state.pollTimer);
  state.pollTimer = 0;
}

// 支付 / 订单状态轮询：
// - 串行 setTimeout（上一次请求返回后再排下一次），不会因接口慢导致请求堆叠
// - 前 30 次 1.5s、30–60 次 3s、之后 5s，最多约 30 分钟，覆盖付款二维码有效期
// - 到账后重试拉取 /api/me，确保积分/会员展示同步为到账后的状态
function startOrderPoll(id) {
  stopOrderPoll();
  let tries = 0;
  const MAX_TRIES = 380;
  const before = state.user ? { points: Number(state.user.points) || 0, forever: !!state.user.forever } : null;
  const delayFor = (n) => (n < 30 ? 1500 : n < 60 ? 3000 : 5000);
  const tick = async () => {
    tries++;
    let next = true;
    try {
      const o = await api("/api/orders/" + encodeURIComponent(id));
      const el = $("#order-status");
      if (o.status === "paid") {
        stopOrderPoll();
        next = false;
        savePendingBuy("", "");
        // 支付已由服务端验签确认；再拉取最新权益（支付宝侧权益可能有秒级延迟），确认积分/会员到账
        const credited = await refreshUserAfterPaid(before);
        toast(credited ? "支付成功，已到账" : "支付成功，权益同步中，请稍后刷新查看", credited ? "ok" : "info");
        const curHead = currentRoute().head;
        if (curHead === "me") navigate("/me");
        else if (curHead === "pay") navigate("/me?order=" + encodeURIComponent(id));
        else route();
        return;
      }
      if (o.status === "closed" || o.status === "refunded") {
        stopOrderPoll();
        next = false;
        savePendingBuy("", "");
        if (el) el.textContent = o.status === "refunded" ? "该订单已退款，如有疑问请联系客服" : "订单已关闭，如有疑问请联系客服";
        return;
      }
      if (el && o.provider === "opcpay") {
        if (o.txStatus === "PAID") el.textContent = "已收到付款，正在同步权益…";
        else if (o.txStatus === "PENDING" || o.txStatus === "UNKNOWN") el.textContent = "正在等待支付宝确认付款结果…";
      }
      if (tries >= MAX_TRIES) {
        stopOrderPoll();
        next = false;
        if (el) el.textContent = "支付结果确认中，请稍后刷新页面查看";
      }
    } catch (e) {
      if (e && e.status === 401) {
        stopOrderPoll();
        return;
      }
      if (tries >= MAX_TRIES) {
        stopOrderPoll();
        next = false;
      }
    }
    if (next) state.pollTimer = setTimeout(tick, delayFor(tries));
  };
  state.pollTimer = setTimeout(tick, 1200);
}

/* ---------------- 后台管理 ---------------- */

function adminNotice(msg) {
  setTitle("管理后台");
  state.routeSeq++;
  $("#app").innerHTML = `<div class="empty-card"><div class="empty-icon">${ico("shield")}</div><h2>管理后台</h2><p>${esc(
    msg,
  )}</p><a class="btn btn-primary" href="${esc(loginHref("/admin"))}">用管理员邮箱登录</a></div>`;
}
async function admin() {
  const seq = ++state.routeSeq;
  setTitle("管理后台");
  if (!state.user) return adminNotice("请先使用管理员邮箱登录");
  if (!state.user.isAdmin) return adminNotice(`当前账号（${state.user.email}）无管理员权限`);
  const prev = state.admin || {};
  if (!state.admin) $("#app").innerHTML = loadingBlock("加载后台数据…");
  try {
    const [tplRes, catRes, ordRes, userRes, subRes, catalog, advRes, advCommRes, redeemRes] = await Promise.all([
      api("/api/admin/templates"),
      api("/api/admin/categories"),
      api("/api/admin/orders"),
      api("/api/admin/users"),
      api("/api/admin/submissions"),
      api("/api/catalog"),
      api("/api/admin/advocates"),
      api("/api/admin/advocate/commissions"),
      api("/api/admin/redeem-codes"),
    ]);
    if (seq !== state.routeSeq) return;
    state.catalog = catalog;
    state.admin = {
      templates: tplRes.templates,
      categories: catRes.categories,
      orders: ordRes.orders,
      users: userRes.users || [],
      userSummary: userRes.summary || null,
      submissions: (subRes && subRes.submissions) || [],
      advocates: (advRes && advRes.advocates) || [],
      advSummary: (advRes && advRes.summary) || null,
      advCommissions: (advCommRes && advCommRes.commissions) || [],
      advMonth: prev.advMonth || lastMonthYmd(),
      advSettle: null,
      redeemCodes: (redeemRes && redeemRes.codes) || [],
      redeemSummary: (redeemRes && redeemRes.summary) || null,
      redeemKind: prev.redeemKind || "points",
      redeemNew: prev.redeemNew || [],
      redeemPoints: prev.redeemPoints || "",
      redeemCount: prev.redeemCount || "1",
      redeemNote: prev.redeemNote || "",
      subFilter: prev.subFilter || "pending",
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
    if (e.status === 401) return goLogin("/admin");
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
  const userCount = (userSummary && userSummary.total) || users.length;
  $("#app").innerHTML = `
  <div class="page-head admin-head">
    <div><h1>管理后台</h1><p>管理员 ${esc(
      state.user.email,
    )} · 模板发布、注册用户、分类与订单管理</p></div>
    <div class="admin-head-actions">
      <button class="btn btn-ghost btn-sm" type="button" onclick="admin()">${ico("refresh")} 刷新</button>
      <a class="btn btn-ghost btn-sm" href="/category?id=all">${ico("eye")} 查看前台</a>
    </div>
  </div>
  <div class="admin-tabs" role="tablist">
    <button type="button" role="tab" class="${tab === "templates" ? "on" : ""}" onclick="setAdminTab('templates')">${ico("box")} 模板管理<span class="tab-count">${templates.length}</span></button>
    <button type="button" role="tab" class="${tab === "categories" ? "on" : ""}" onclick="setAdminTab('categories')">${ico("sparkle")} 分类管理<span class="tab-count">${categories.length}</span></button>
    <button type="button" role="tab" class="${tab === "submissions" ? "on" : ""}" onclick="setAdminTab('submissions')">${ico("upload")} 投稿审核<span class="tab-count">${(state.admin.submissions || []).filter((x) => x.status === "pending").length}</span></button>
    <button type="button" role="tab" class="${tab === "users" ? "on" : ""}" onclick="setAdminTab('users')">${ico("user")} 用户管理<span class="tab-count">${userCount}</span></button>
    <button type="button" role="tab" class="${tab === "orders" ? "on" : ""}" onclick="setAdminTab('orders')">${ico("clock")} 订单管理<span class="tab-count">${orders.length}</span></button>
    <button type="button" role="tab" class="${tab === "advocates" ? "on" : ""}" onclick="setAdminTab('advocates')">${ico("coins")} 共创计划<span class="tab-count">${(state.admin.advocates || []).length}</span></button>
    <button type="button" role="tab" class="${tab === "redeem" ? "on" : ""}" onclick="setAdminTab('redeem')">${ico("coin")} 兑换码<span class="tab-count">${(state.admin.redeemSummary && state.admin.redeemSummary.total) || 0}</span></button>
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
          : tab === "submissions"
            ? subTabHtml()
            : tab === "advocates"
              ? advAdminHtml()
              : tab === "redeem"
                ? redeemAdminHtml()
                : orderTabHtml()
  }`;
  if (tab === "advocates" && !state.admin.advSettle) adminLoadAdvSettle();
}

/* ---- 兑换码管理 ---- */
function redeemRowHtml(r) {
  const st =
    r.status === "used"
      ? '<span class="adv-st adv-st-ok">已使用</span>'
      : r.status === "disabled"
        ? '<span class="adv-st adv-st-muted">已作废</span>'
        : '<span class="adv-st adv-st-warn">未使用</span>';
  const benefit = r.kind === "forever" ? "永久会员" : `${esc(r.points)} 积分`;
  const usedBy = r.status === "used" ? esc(r.usedByNickname || r.usedByEmail || (r.usedBy ? "用户 " + r.usedBy : "—")) : "—";
  const usedBySub = r.status === "used" && r.usedByNickname && r.usedByEmail ? `<div class="rp-head-hint">${esc(r.usedByEmail)}</div>` : "";
  const ops =
    `<button class="btn btn-ghost btn-xs" type="button" data-code="${esc(r.displayCode)}" onclick="copyRedeemCode(this)">${ico("copy")} 复制</button>` +
    (r.status === "active"
      ? `<button class="btn btn-ghost btn-xs" type="button" onclick="adminRedeemSetStatus(${r.id}, 'disabled')">作废</button>`
      : r.status === "disabled"
        ? `<button class="btn btn-ghost btn-xs" type="button" onclick="adminRedeemSetStatus(${r.id}, 'active')">恢复</button>`
        : "");
  return `<tr>
    <td class="redeem-code-cell" data-label="兑换码"><span class="mono">${esc(r.displayCode)}</span></td>
    <td data-label="权益">${benefit}</td>
    <td data-label="状态">${st}</td>
    <td class="muted" data-label="创建时间">${esc(fmtDateTime(r.createdAt))}</td>
    <td data-label="使用人">${usedBy}${usedBySub}</td>
    <td class="muted" data-label="使用时间">${r.usedAt ? esc(fmtDateTime(r.usedAt)) : "—"}</td>
    <td class="muted" data-label="备注">${esc(r.note || "—")}</td>
    <td class="adv-admin-ops" data-label="操作">${ops}</td>
  </tr>`;
}
function redeemAdminHtml() {
  const a = state.admin;
  const list = a.redeemCodes || [];
  const s = a.redeemSummary || {};
  const kind = a.redeemKind === "forever" ? "forever" : "points";
  const fresh = a.redeemNew || [];
  const freshHtml = fresh.length
    ? `<div class="redeem-new">
        <div class="redeem-new-head"><strong>本次生成 ${fresh.length} 个兑换码</strong><button class="btn btn-ghost btn-xs" type="button" onclick="adminRedeemCopyNew()">${ico("copy")} 复制全部</button></div>
        <textarea id="redeem-new-text" readonly rows="${Math.min(8, Math.max(2, fresh.length))}">${esc(fresh.join("\n"))}</textarea>
      </div>`
    : "";
  return `<div class="admin-panel">
      <div class="panel-head">
        <div><h3>兑换码</h3><p>生成积分或永久会员兑换码 · 用户在「定价」页面输入兑换码领取 · 共 ${s.total || 0} 个（未使用 ${s.active || 0} / 已使用 ${s.used || 0} / 已作废 ${s.disabled || 0}）</p></div>
      </div>
      <div class="redeem-create">
        <div class="redeem-kind" role="group" aria-label="兑换码类型">
          <button type="button" class="${kind === "points" ? "on" : ""}" onclick="setRedeemKind('points')">积分兑换码</button>
          <button type="button" class="${kind === "forever" ? "on" : ""}" onclick="setRedeemKind('forever')">永久会员兑换码</button>
        </div>
        <div class="redeem-create-row">
          <div class="redeem-field" id="redeem-points-row" ${kind === "forever" ? 'style="display:none"' : ""}>
            <label for="redeem-points">积分数量</label>
            <input id="redeem-points" type="number" min="1" max="1000000" step="1" placeholder="如 100" value="${esc(a.redeemPoints || "")}" oninput="state.admin.redeemPoints = this.value">
            <div class="redeem-quick">
              ${[100, 300, 500].map((n) => `<button type="button" class="btn btn-ghost btn-xs" onclick="setRedeemPoints(${n})">${n}</button>`).join("")}
            </div>
          </div>
          <div class="redeem-field">
            <label for="redeem-count">生成数量</label>
            <input id="redeem-count" type="number" min="1" max="100" step="1" value="${esc(a.redeemCount || "1")}" oninput="state.admin.redeemCount = this.value">
          </div>
          <div class="redeem-field redeem-field-note">
            <label for="redeem-note">备注 <small>选填，仅后台可见</small></label>
            <input id="redeem-note" maxlength="100" placeholder="如：小红书活动 / 老用户补偿" value="${esc(a.redeemNote || "")}" oninput="state.admin.redeemNote = this.value">
          </div>
          <button id="redeem-create-btn" class="btn btn-primary" type="button" onclick="adminRedeemCreate()">${ico("plus")} 生成兑换码</button>
        </div>
        <p class="rp-head-hint" style="margin:10px 0 0">积分码可填 100 / 300 / 500 或任意 1–1,000,000 的整数，单次最多生成 100 个；${kind === "forever" ? "永久会员兑换码每个可开通 1 个账号的永久会员。" : "用户兑换后积分立即到账。"}</p>
        ${freshHtml}
      </div>
    </div>
    <section class="admin-panel adv-admin-sec">
      <div class="panel-head"><div><h3>兑换码列表</h3><p>最近 ${list.length} 个 · 已使用的兑换码不可作废；用户兑换后积分 / 永久会员立即到账</p></div></div>
      ${
        list.length
          ? `<div class="card-table"><div class="table-wrap"><table class="redeem-table">
        <thead><tr><th>兑换码</th><th>权益</th><th>状态</th><th>创建时间</th><th>使用人</th><th>使用时间</th><th>备注</th><th class="ops-col">操作</th></tr></thead>
        <tbody>${list.map(redeemRowHtml).join("")}</tbody></table></div></div>`
          : `<div class="cr-empty">还没有兑换码，在上方选择类型与面额后点击「生成兑换码」</div>`
      }
    </section>`;
}
function setRedeemKind(kind) {
  if (!state.admin) return;
  state.admin.redeemKind = kind === "forever" ? "forever" : "points";
  renderAdmin();
}
function setRedeemPoints(n) {
  if (!state.admin) return;
  state.admin.redeemPoints = String(n);
  const el = document.getElementById("redeem-points");
  if (el) el.value = String(n);
}
async function adminRedeemCreate() {
  if (!state.admin) return;
  const kind = state.admin.redeemKind === "forever" ? "forever" : "points";
  const pointsEl = document.getElementById("redeem-points");
  const countEl = document.getElementById("redeem-count");
  const noteEl = document.getElementById("redeem-note");
  const pointsRaw = pointsEl ? pointsEl.value.trim() : "";
  const countRaw = countEl ? countEl.value.trim() : "1";
  const note = noteEl ? noteEl.value.trim() : "";
  let points = 0;
  if (kind === "points") {
    points = Number(pointsRaw);
    if (!pointsRaw || !Number.isInteger(points) || points < 1 || points > 1000000) {
      return toast("请输入正确的积分数量（1–1000000 的整数）", "err");
    }
  }
  const count = Number(countRaw);
  if (!countRaw || !Number.isInteger(count) || count < 1 || count > 100) {
    return toast("生成数量需为 1–100 的整数", "err");
  }
  const btn = document.getElementById("redeem-create-btn");
  if (btn) {
    btn.disabled = true;
    btn.textContent = "生成中…";
  }
  try {
    const r = await api("/api/admin/redeem-codes", { method: "POST", body: { kind, points, count, note } });
    state.admin.redeemNew = r.created || [];
    state.admin.redeemPoints = "";
    state.admin.redeemCount = "1";
    state.admin.redeemNote = "";
    toast(`已生成 ${(r.created || []).length} 个兑换码`, "ok");
    await adminReloadRedeem();
  } catch (e) {
    if (e.status === 401) return goLogin("/admin");
    toast(e.message, "err");
    if (btn) {
      btn.disabled = false;
      btn.innerHTML = `${ico("plus")} 生成兑换码`;
    }
  }
}
async function adminReloadRedeem() {
  try {
    const r = await api("/api/admin/redeem-codes");
    if (!state.admin) return;
    state.admin.redeemCodes = r.codes || [];
    state.admin.redeemSummary = r.summary || null;
    if (state.admin.tab === "redeem") renderAdmin();
  } catch (e) {
    if (e.status === 401) return goLogin("/admin");
    toast(e.message, "err");
  }
}
async function adminRedeemSetStatus(id, status) {
  if (status === "disabled" && !confirm("作废该兑换码？作废后用户将无法使用（可随时恢复）。")) return;
  try {
    await api(`/api/admin/redeem-codes/${id}`, { method: "POST", body: { status } });
    toast(status === "disabled" ? "已作废" : "已恢复", "ok");
    await adminReloadRedeem();
  } catch (e) {
    toast(e.message, "err");
  }
}
function copyRedeemCode(btn) {
  const code = btn && btn.getAttribute("data-code");
  if (code) copyToClipboard(code, () => toast("兑换码已复制", "ok"));
}
function adminRedeemCopyNew() {
  const ta = document.getElementById("redeem-new-text");
  const text = ta ? ta.value : ((state.admin && state.admin.redeemNew) || []).join("\n");
  if (text) copyToClipboard(text, () => toast("已复制全部兑换码", "ok"));
}

/* ---- 共创计划管理 ---- */
function lastMonthYmd() {
  const d = new Date();
  const m = new Date(d.getFullYear(), d.getMonth() - 1, 1);
  return `${m.getFullYear()}-${String(m.getMonth() + 1).padStart(2, "0")}`;
}
function advAdminStatusText(status) {
  return status === "frozen" ? "已冻结" : status === "revoked" ? "已取消" : "正常";
}
function advAdminStatusCls(status) {
  return status === "frozen" ? "adv-st-warn" : status === "revoked" ? "adv-st-muted" : "adv-st-ok";
}
function advSettleHtml() {
  const a = state.admin;
  if (!a || !a.advSettle) return `<p class="rp-head-hint" style="padding:12px 0">正在加载 ${esc(a ? a.advMonth : "")} 的结算数据…</p>`;
  const s = a.advSettle;
  const items = s.items || [];
  if (!items.length) return `<div class="cr-empty">${esc(s.month)} 没有待结算或已生成的结算单</div>`;
  const rows = items
    .map((it) => {
      const st = it.settlement;
      const active = it.status === "active";
      const canCreate = !st && it.pendingCents > 0 && active;
      const statusCell = st
        ? `${st.status === "paid" ? '<span class="adv-st adv-st-ok">已打款</span>' : '<span class="adv-st adv-st-warn">待打款</span>'}${
            st.paidAt ? `<div class="rp-head-hint">${esc(fmtDateTime(st.paidAt))}</div>` : ""
          }`
        : it.pendingCents > 0
          ? active
            ? '<span class="adv-st adv-st-warn">待生成结算单</span>'
            : `<span class="adv-st adv-st-muted">账户${advAdminStatusText(it.status)}，不结算</span>`
          : "—";
      const actions = st
        ? st.status === "pending"
          ? `<button class="btn btn-primary btn-xs" type="button" onclick="adminAdvPay(${st.id})">标记已打款</button>`
          : `<button class="btn btn-ghost btn-xs" type="button" onclick="adminAdvReopen(${st.id})">撤回打款</button>`
        : canCreate
          ? `<button class="btn btn-dark btn-xs" type="button" onclick="adminAdvCreate(${it.advocateId})">生成结算单</button>`
          : "";
      const pay = `<strong>${esc(it.alipayName || "—")}</strong><div class="rp-head-hint">${esc(it.alipayAccount || "未填支付宝")}</div>${
        it.alipayQr ? `<a class="adv-admin-qr" href="${esc(mediaUrl(it.alipayQr))}" target="_blank" rel="noopener">查看收款码</a>` : ""
      }`;
      const who = `<strong>${esc(it.realName || it.nickname || it.email)}</strong><div class="rp-head-hint">${esc(it.email)} · ${esc(it.code)} · ${esc(it.levelName || "共创伙伴")} ${it.rate || 50}%</div>`;
      return `<tr>
      <td data-label="推广者">${who}</td>
      <td data-label="支付宝收款">${pay}</td>
      <td class="adv-amt" data-label="佣金">${st ? advMoney(st.amountCents) : advMoney(it.pendingCents)}</td>
      <td data-label="订单数">${st ? esc(st.orderCount) : esc(it.pendingCount)} 单</td>
      <td data-label="状态">${statusCell}${st && st.note ? `<div class="rp-head-hint">${esc(st.note)}</div>` : ""}</td>
      <td class="adv-admin-ops" data-label="操作">${actions}</td>
    </tr>`;
    })
    .join("");
  return `<div class="card-table"><div class="table-wrap"><table class="adv-settle-table">
    <thead><tr><th>推广者</th><th>支付宝收款</th><th>${esc(s.month)} 佣金</th><th>订单数</th><th>状态</th><th class="ops-col">操作</th></tr></thead>
    <tbody>${rows}</tbody>
  </table></div></div>
  <p class="rp-head-hint" style="margin-top:8px">待生成 ${advMoney(s.totals.pendingCents)} · 已生成待打款 ${advMoney(s.totals.unpaidCents)} · 已打款 ${advMoney(s.totals.paidCents)}</p>`;
}
function advAdminCardHtml(a) {
  const st = a.stats || {};
  const badge = `<span class="adv-st ${advAdminStatusCls(a.status)}">${advAdminStatusText(a.status)}</span>`;
  const qr = a.alipayQr
    ? `<a class="adv-admin-qr" href="${esc(mediaUrl(a.alipayQr))}" target="_blank" rel="noopener">查看收款码</a>`
    : '<span class="rp-head-hint">未上传收款码</span>';
  const contact =
    [a.contactPhone ? `手机 ${a.contactPhone}` : "", a.contactWechat ? `微信 ${a.contactWechat}` : ""].filter(Boolean).join(" · ") || "—";
  const chanText = (Array.isArray(a.channels) && a.channels.length ? a.channels : [a.channel]).filter(Boolean).join("、") || "—";
  const promoBits = [
    a.audienceSize ? `量级：${a.audienceSize}` : "",
    a.platformAccount ? `账号：${a.platformAccount}` : "",
    a.promoStyle ? `方式：${a.promoStyle}` : "",
    a.channelOther ? `其他渠道：${a.channelOther}` : "",
    a.bio ? `说明：${a.bio}` : "",
  ].filter(Boolean);
  return `<div class="adv-admin-item">
    <div class="adv-admin-item-head">
      <div>
        <strong>${esc(a.realName || a.nickname || a.email)}</strong> ${advBadgeHtml(a)}
        <span class="rp-head-hint">${esc(a.email)} · 邀请码 ${esc(a.code)} · 加入于 ${esc(fmtDateTime(a.joinedAt))}</span>
      </div>
      <div class="adv-admin-item-ops">
        ${
          a.status === "revoked"
            ? `<button class="btn btn-ghost btn-xs" type="button" onclick="adminAdvSetStatus(${a.id}, 'active')">恢复资格</button>`
            : `${
                a.status !== "frozen"
                  ? `<button class="btn btn-ghost btn-xs" type="button" onclick="adminAdvSetStatus(${a.id}, 'frozen')">冻结</button>`
                  : `<button class="btn btn-ghost btn-xs" type="button" onclick="adminAdvSetStatus(${a.id}, 'active')">恢复</button>`
              }
              <button class="btn btn-ghost btn-xs" type="button" onclick="adminAdvSetStatus(${a.id}, 'revoked')">取消资格</button>`
        }
      </div>
    </div>
    <div class="adv-admin-grid">
      <div><span>数据</span><p>邀请注册 <strong>${st.invited || 0}</strong> · 有效成交 <strong>${st.effective || 0}</strong> · 待结算 <strong>${advMoney(
        st.pendingCents,
      )}</strong> · 已结算 <strong>${advMoney(st.settledCents)}</strong></p></div>
      <div><span>联系方式</span><p>${esc(a.contactEmail || a.email)} · ${esc(contact)}</p></div>
      <div><span>推广渠道</span><p>${esc(chanText)}</p></div>
      <div><span>推广情况</span><p>${esc(promoBits.join(" · ") || "—")}</p></div>
      <div><span>支付宝收款</span><p>${esc(a.alipayName || "—")} · ${esc(a.alipayAccount || "未填写")} ${qr}</p></div>
      <div><span>档位与状态</span><p>${esc(a.levelName || "共创伙伴")} · 返佣 ${esc(a.rate || 50)}% · ${badge}</p></div>
    </div>
    <div class="adv-admin-edit">
      <button class="btn btn-ghost btn-xs" type="button" onclick="adminAdvToggleEdit(${a.id})">${ico("edit")} 修改推广资料</button>
      <div class="adv-admin-edit-panel" id="adv-edit-${a.id}" hidden>
        <div class="adv-admin-edit-grid">
          <div class="adv-admin-edit-chips" id="adv-edit-ch-${a.id}">${ADV_DEFAULT_CHANNELS.map(
            (c) => `<label class="adv-chip"><input type="checkbox" value="${esc(c)}" ${chanText.split("、").includes(c) ? "checked" : ""}><span>${esc(c)}</span></label>`,
          ).join("")}</div>
          <label class="field"><span>粉丝 / 私域量级</span><select id="adv-edit-aud-${a.id}"><option value="">未填写</option>${ADV_DEFAULT_AUDIENCES.map(
            (x) => `<option value="${esc(x)}" ${a.audienceSize === x ? "selected" : ""}>${esc(x)}</option>`,
          ).join("")}</select></label>
          <label class="field"><span>主要平台账号或主页链接</span><input id="adv-edit-plat-${a.id}" maxlength="200" value="${esc(a.platformAccount || "")}"></label>
          <label class="field"><span>推广方式</span><input id="adv-edit-style-${a.id}" maxlength="200" value="${esc(a.promoStyle || "")}"></label>
          <label class="field"><span>其他渠道说明</span><input id="adv-edit-other-${a.id}" maxlength="200" value="${esc(a.channelOther || "")}"></label>
          <label class="field adv-admin-edit-bio"><span>补充说明</span><input id="adv-edit-bio-${a.id}" maxlength="300" value="${esc(a.bio || "")}"></label>
        </div>
        <div class="adv-admin-edit-ops">
          <button class="btn btn-primary btn-xs" type="button" onclick="adminAdvSaveProfile(${a.id})">保存资料</button>
          <button class="btn btn-ghost btn-xs" type="button" onclick="adminAdvToggleEdit(${a.id})">收起</button>
        </div>
      </div>
    </div>
    <div class="adv-admin-note">
      <input id="adv-note-${a.id}" maxlength="500" placeholder="管理员备注（如风控、打款说明）" value="${esc(a.adminNote || "")}">
      <button class="btn btn-ghost btn-xs" type="button" onclick="adminAdvSaveNote(${a.id})">保存备注</button>
    </div>
  </div>`;
}
function adminAdvToggleEdit(id) {
  const el = document.getElementById("adv-edit-" + id);
  if (el) el.hidden = !el.hidden;
}
async function adminAdvSaveProfile(id) {
  const chips = Array.from(document.querySelectorAll(`#adv-edit-ch-${id} input:checked`)).map((x) => x.value);
  const val = (k) => {
    const el = document.getElementById("adv-edit-" + k + "-" + id);
    return el ? String(el.value || "").trim() : "";
  };
  if (!chips.length) return toast("请至少选择一个推广渠道", "warn");
  const body = {
    channels: chips,
    audienceSize: val("aud"),
    platformAccount: val("plat"),
    promoStyle: val("style"),
    channelOther: val("other"),
    bio: val("bio"),
  };
  try {
    await api(`/api/admin/advocates/${id}`, { method: "POST", body });
    toast("推广资料已保存", "ok");
    await adminReloadAdv();
  } catch (e) {
    toast(e.message, "err");
  }
}
function advAdminHtml() {
  const a = state.admin;
  const list = a.advocates || [];
  const s = a.advSummary || {};
  const comms = a.advCommissions || [];
  const commRows = comms
    .map(
      (c) => `<tr>
      <td class="muted" data-label="时间">${esc(fmtDateTime(c.time))}</td>
      <td data-label="推广者">${esc(c.inviterName || c.inviterNickname || c.inviterEmail)} <span class="muted">${esc(c.inviterCode)}</span></td>
      <td data-label="被邀请用户">${esc(c.buyer)}</td>
      <td data-label="订单">${esc(c.orderName || "—")}${c.orderId ? `<span class="rp-head-hint"> ${esc(c.orderId)}</span>` : ""}</td>
      <td data-label="实付">${c.kind === "clawback" ? "—" : advMoney(c.orderAmountCents)}</td>
      <td data-label="比例">${c.kind === "clawback" ? "—" : `${esc(c.rate)}%`}</td>
      <td class="adv-amt${c.amountCents < 0 ? " adv-neg" : ""}" data-label="佣金">${advMoney(c.amountCents)}</td>
      <td data-label="状态">${
        c.kind === "clawback"
          ? `<span class="adv-st adv-st-warn">退款扣回</span>`
          : c.status === "void"
            ? `<span class="adv-st adv-st-muted">已作废</span>`
            : c.status === "settled"
              ? `<span class="adv-st adv-st-ok">已结算</span>`
              : `<span class="adv-st adv-st-warn">待结算</span>`
      }</td>
    </tr>`,
    )
    .join("");
  return `<div class="admin-panel">
      <div class="panel-head">
        <div><h3>共创计划</h3><p>共 ${list.length} 位共创伙伴 · 统一 50% 返佣 · 每月底结算上月佣金</p></div>
      </div>
      <div class="stat-grid admin-stats adv-admin-stats">
        <div class="stat-card"><div class="stat-top"><span>推广者</span><i class="stat-ico">${ico("share")}</i></div><strong>${s.total || 0}</strong><small>正常 ${s.active || 0} 位</small></div>
        <div class="stat-card"><div class="stat-top"><span>有效成交用户</span><i class="stat-ico">${ico("check")}</i></div><strong>${s.effectiveUsers || 0}</strong><small>累计有效成交</small></div>
        <div class="stat-card"><div class="stat-top"><span>待结算佣金</span><i class="stat-ico">${ico("clock")}</i></div><strong>${advMoney(s.pendingCents)}</strong><small>含未生成结算单</small></div>
        <div class="stat-card"><div class="stat-top"><span>已结算佣金</span><i class="stat-ico">${ico("coin")}</i></div><strong>${advMoney(s.settledCents)}</strong><small>已生成结算单</small></div>
      </div>
    </div>
    <section class="admin-panel adv-admin-sec">
      <div class="panel-head">
        <div><h3>月度结算</h3><p>选择月份 → 生成结算单 → 线下支付宝打款后标记已打款；默认结算上一个月</p></div>
        <div class="adv-admin-month">
          <input type="month" id="adv-month" aria-label="结算月份" value="${esc(a.advMonth || "")}" onchange="setAdvMonth(this.value)">
          <button class="btn btn-ghost btn-sm" type="button" onclick="adminLoadAdvSettle()">${ico("refresh")} 刷新</button>
          <button class="btn btn-dark btn-sm" type="button" onclick="adminAdvCreateAll()">${ico("check")} 生成该月全部结算单</button>
        </div>
      </div>
      <div id="adv-settle-box">${advSettleHtml()}</div>
    </section>
    <section class="admin-panel adv-admin-sec">
      <div class="panel-head"><div><h3>推广者</h3><p>统一 50% 档位 · 入驻资料、推广情况、状态与收款信息；冻结/取消期间不产生新佣金且不结算</p></div></div>
      ${list.length ? `<div class="adv-admin-list">${list.map(advAdminCardHtml).join("")}</div>` : emptyState("coins", "还没有推广者", "用户在「共创计划」页面填写推广资料与收款信息并开通后会显示在这里")}
    </section>
    <section class="admin-panel adv-admin-sec">
      <div class="panel-head"><div><h3>佣金明细</h3><p>最近 ${comms.length} 条返佣记录（含退款作废与扣回）</p></div></div>
      ${
        comms.length
          ? `<div class="card-table"><div class="table-wrap"><table class="adv-settle-table">
        <thead><tr><th>时间</th><th>推广者</th><th>被邀请用户</th><th>订单</th><th>实付</th><th>比例</th><th>佣金</th><th>状态</th></tr></thead>
        <tbody>${commRows}</tbody></table></div></div>`
          : `<div class="cr-empty">暂无佣金记录</div>`
      }
    </section>`;
}
function setAdvMonth(v) {
  if (!state.admin) return;
  state.admin.advMonth = v || lastMonthYmd();
  state.admin.advSettle = null;
  adminLoadAdvSettle();
}
async function adminLoadAdvSettle() {
  if (!state.admin) return;
  const month = state.admin.advMonth || lastMonthYmd();
  state.admin.advSettle = null;
  const box = $("#adv-settle-box");
  if (box) box.innerHTML = `<p class="rp-head-hint" style="padding:12px 0">正在加载 ${esc(month)} 的结算数据…</p>`;
  try {
    const data = await api("/api/admin/advocate/settlements?month=" + encodeURIComponent(month));
    if (!state.admin || state.admin.advMonth !== month) return;
    state.admin.advSettle = data;
    const el = $("#adv-settle-box");
    if (el) el.innerHTML = advSettleHtml();
  } catch (e) {
    if (e.status === 401) return goLogin("/admin");
    const el = $("#adv-settle-box");
    if (el) el.innerHTML = `<p class="cr-empty">结算数据加载失败：${esc(e.message)}</p>`;
  }
}
async function adminReloadAdv() {
  try {
    const [advRes, commRes] = await Promise.all([api("/api/admin/advocates"), api("/api/admin/advocate/commissions")]);
    if (!state.admin) return;
    state.admin.advocates = (advRes && advRes.advocates) || [];
    state.admin.advSummary = (advRes && advRes.summary) || null;
    state.admin.advCommissions = (commRes && commRes.commissions) || [];
    state.admin.advSettle = null;
    if (state.admin.tab === "advocates") renderAdmin();
  } catch (e) {
    if (e.status === 401) return goLogin("/admin");
    toast(e.message, "err");
  }
}
async function adminAdvCreate(advocateId) {
  if (!state.admin) return;
  try {
    const r = await api("/api/admin/advocate/settlements", { method: "POST", body: { month: state.admin.advMonth, advocateId } });
    toast(r.created ? `已生成 ${r.created} 张结算单` : "没有可结算的佣金", r.created ? "ok" : "info");
    await adminReloadAdv();
  } catch (e) {
    toast(e.message, "err");
  }
}
async function adminAdvCreateAll() {
  if (!state.admin) return;
  const month = state.admin.advMonth;
  if (!confirm(`确定为 ${month} 生成全部待结算的结算单？生成后对应佣金将标记为已结算（待打款）。`)) return;
  try {
    const r = await api("/api/admin/advocate/settlements", { method: "POST", body: { month } });
    toast(r.created ? `已生成 ${r.created} 张结算单，跳过 ${r.skipped} 位` : "没有可结算的佣金", r.created ? "ok" : "info");
    await adminReloadAdv();
  } catch (e) {
    toast(e.message, "err");
  }
}
async function adminAdvPay(id) {
  if (!confirm("确认已通过支付宝完成打款？标记后将计入已结算佣金，可在推广者页面看到「已打款」。")) return;
  try {
    await api(`/api/admin/advocate/settlements/${id}/pay`, { method: "POST", body: {} });
    toast("已标记为已打款", "ok");
    await adminReloadAdv();
  } catch (e) {
    toast(e.message, "err");
  }
}
async function adminAdvReopen(id) {
  if (!confirm("撤回「已打款」标记？结算单将恢复为待打款。")) return;
  try {
    await api(`/api/admin/advocate/settlements/${id}/reopen`, { method: "POST", body: {} });
    toast("已撤回打款标记", "ok");
    await adminReloadAdv();
  } catch (e) {
    toast(e.message, "err");
  }
}
async function adminAdvPatch(id, body, okMsg) {
  try {
    await api(`/api/admin/advocates/${id}`, { method: "POST", body });
    if (okMsg) toast(okMsg, "ok");
    await adminReloadAdv();
  } catch (e) {
    toast(e.message, "err");
  }
}
function adminAdvSetStatus(id, status) {
  const cur = ((state.admin && state.admin.advocates) || []).find((x) => x.id === id);
  const label =
    status === "frozen"
      ? "冻结该推广者？冻结期间不产生新佣金且不结算。"
      : status === "revoked"
        ? "取消该推广者的共创计划资格？此操作会停止其后续所有佣金。"
        : cur && cur.status === "revoked"
          ? "恢复该推广者的共创计划资格？恢复后重新产生新佣金并参与结算。"
          : "恢复该推广者的正常状态？恢复后重新产生新佣金并参与结算。";
  if (!confirm(label)) {
    // 取消后下拉框/按钮状态恢复原样
    adminReloadAdv();
    return;
  }
  adminAdvPatch(id, { status }, status === "active" ? "已恢复" : status === "frozen" ? "已冻结" : "已取消资格");
}
function adminAdvSaveNote(id) {
  const el = document.getElementById("adv-note-" + id);
  adminAdvPatch(id, { adminNote: el ? el.value : "" }, "备注已保存");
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
          <span class="tpl-thumb" style="${src || autoImgs.length ? "background:#fff" : coverBg(t)}">${thumbInner}</span>
          <span class="tpl-info">
            <strong>${esc(t.title)}</strong>
            <small>${esc(t.catName)} · ${esc(tplRatioLabel(t))} · ${t.points} 积分</small>
            ${tagsOf(t).length ? `<small class="tpl-tags">${tagsOf(t).slice(0, 4).map((x) => `#${esc(x)}`).join(" ")}</small>` : ""}
            <small class="tpl-stats">解锁 ${t.unlocks} · 收藏 ${t.favs}</small>
          </span>
        </button>
        <div class="tpl-item-actions">
          <a class="icon-btn" href="/template?id=${encodeURIComponent(t.id)}" target="_blank" rel="noopener" title="前台预览" aria-label="前台预览">${ico("eye")}</a>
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

function tplItemCardHtml(it, i, ratio) {
  const x = it || {};
  const image = x.image || "";
  const src = mediaUrl(image);
  return `<div class="item-card" data-item data-params="${esc(x.params || "")}" data-tips="${esc(x.tips || "")}">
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
    // 参数建议 / 使用技巧已统一为全站默认，不再提供输入，保存时沿用条目原有数据不覆盖
    params: card.dataset.params || "",
    tips: card.dataset.tips || "",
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
  const hasContent = !!(cur.title || cur.image || (cur.promptZh || "").trim() || (cur.promptEn || "").trim() || (cur.params || "").trim() || (cur.tips || "").trim());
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
    if (err.status === 401) return goLogin("/admin");
    toast(err.message, "err");
  } finally {
    if (btn) btn.disabled = false;
  }
}

// 效果示例：[{before, after, label}] ↔ 每行「原图|出图|说明」文本
function tplEffectList(raw) {
  try {
    const arr = typeof raw === "string" ? JSON.parse(raw || "[]") : raw || [];
    return Array.isArray(arr) ? arr.filter((x) => x && (x.before || x.after)) : [];
  } catch {
    return [];
  }
}
function tplEffectText(raw) {
  return tplEffectList(raw)
    .map((x) => [x.before || "", x.after || "", x.label || ""].join("|"))
    .join("\n");
}
function readTplEffect() {
  const el = $("#t-effect");
  if (!el) return [];
  return String(el.value || "")
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const [before = "", after = "", label = ""] = line.split("|").map((x) => x.trim());
      return { before, after, label: label.slice(0, 60) };
    })
    .filter((x) => x.before || x.after);
}
function tplEditorHtml() {
  const a = state.admin;
  const editing = a.editingTpl ? a.templates.find((x) => x.id === a.editingTpl) : null;
  const draft = !editing ? a.tplDraft : null;
  const t = editing || draft || { points: 20, cat: a.categories[0] ? a.categories[0].id : "" };
  const tagVal = editing ? tagsOf(editing).join(", ") : draft && typeof draft.tagsRaw === "string" ? draft.tagsRaw : "";
  const effectVal = editing ? tplEffectText(editing.effect) : draft && typeof draft.effectText === "string" ? draft.effectText : "";
  const catOpts = a.categories
    .map(
      (c) =>
        `<option value="${esc(c.id)}" ${t.cat === c.id ? "selected" : ""}>${esc(c.icon ? c.icon + " " : "")}${esc(c.name)}</option>`,
    )
    .join("");
  const cover = t.cover || "";
  const curRatio = t.coverMotion === "long" || t.ratio === "long" ? "long" : t.ratio != null ? normalizeRatio(t.ratio) : catRecommendedRatio(t.cat);
  const ratioOpts = [`<option value="" ${curRatio === "" ? "selected" : ""}>原图比例（不裁切）</option>`]
    .concat(RATIO_PRESETS.map(([v, label]) => `<option value="${esc(v)}" ${curRatio === v ? "selected" : ""}>${esc(label)}</option>`))
    .concat(`<option value="long" ${curRatio === "long" ? "selected" : ""}>长图轮播（9:16 · 悬停下滑）</option>`)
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
          ? `<a class="btn btn-ghost btn-sm" href="/template?id=${encodeURIComponent(editing.id)}" target="_blank" rel="noopener">${ico("eye")} 预览</a><button type="button" class="btn btn-ghost btn-sm" onclick="cloneTpl()">${ico("copy")} 复制为新模板</button>`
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
        <div class="cover-drop${cover || coverAutoImgs.length ? " has-img" : ""}${coverAutoImgs.length ? " has-auto" : ""}${curRatio === "long" && cover ? " cover-long" : ""}" id="cover-drop" role="button" tabindex="0" aria-label="上传封面图"
          onclick="pickCover()" ondragover="coverDrag(event,true)" ondragleave="coverDrag(event,false)" ondrop="coverDrop(event)"
          onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();pickCover();}">
          <div class="cover-preview" id="cover-preview">${
            cover
              ? `<img src="${esc(mediaUrl(cover))}" alt="封面预览" onload="coverLongInit(this)">`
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
    <div class="editor-section">
      <h4><span>04</span>效果示例<small class="field-hint">首页「换成你的产品，一样出片」区块取前 3 个有示例的模板展示，最多 4 组</small></h4>
      <textarea id="t-effect" class="tpl-effect-input" rows="3" maxlength="4000" placeholder="每行一组：原图链接|出图链接|可选说明（如：Clarins 精华 → 9 段详情页）&#10;如：/assets/effect/detail-before.webp|/assets/effect/detail-after-cover.webp|原图拍的是雅漾精华">${esc(effectVal)}</textarea>
      <p class="muted small">原图 = 用户随手拍的产品图；出图 = 用本模板提示词生成的效果图。图片链接可先用封面/提示词条目上传，再填到这里；左侧第一组原图会与右侧出图左右对比展示。</p>
    </div>
    <div class="editor-actions">
      <button class="btn btn-primary btn-lg" type="submit" id="tpl-save-btn">${ico("check")} ${editing ? "保存修改" : "发布模板"}</button>
      ${!editing ? `<button type="button" class="btn btn-ghost btn-lg" id="tpl-save-next" onclick="saveTpl(event, true)">${ico("plus")} 发布并继续新建</button>` : ""}
      <button type="button" class="btn btn-ghost" onclick="resetTplForm()">${editing ? "取消编辑" : "清空"}</button>
      <span class="muted small">保存后立即生效${!editing ? " · 编辑中自动暂存草稿" : ""}</span>
    </div>
  </form>`;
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
    effectText: val("#t-effect"),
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
  const val = sel ? sel.value : "";
  const css = ratioToCss(val);
  if (css) drop.style.setProperty("--ratio", css);
  else drop.style.removeProperty("--ratio");
  drop.classList.toggle("cover-auto", !css);
  const img = drop.querySelector("#cover-preview > img");
  const long = val === "long" && !!img;
  drop.classList.toggle("cover-long", long);
  if (long) coverLongInit(img);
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
  const urlInput = $("#t-cover");
  const url = urlInput ? urlInput.value.trim() : "";
  if (url) coverRatioMeta(url);
  scheduleDraftSave();
}
function onRatioChange() {
  applyCoverRatioBox();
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
    if (autoApply && sel && sel.value !== "long") {
      sel.value = detected;
      applyCoverRatioBox();
      scheduleDraftSave();
    }
    const cur = sel ? sel.value : "";
    const g = gcd(w, h);
    const rw = w / g;
    const rh = h / g;
    const dimTxt = rw <= 40 && rh <= 40 ? `${rw}:${rh}` : `${(w / h).toFixed(2)}:1`;
    if (cur === "long") {
      m.textContent = `原图 ${w}×${h}（${dimTxt}）· 长图轮播：封面按 9:16 展示，鼠标移入时从上到下缓慢滚动展示整张长图`;
      m.className = "cover-ratio-hint ok";
    } else if (!cur) {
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
    preview.innerHTML = `<img src="${esc(src)}" alt="封面预览" onload="coverLongInit(this)">`;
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
    if (err.status === 401) return goLogin("/admin");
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

function setSubFilter(f) {
  if (!state.admin) return;
  state.admin.subFilter = f;
  renderAdmin();
}
function subTabHtml() {
  const a = state.admin;
  const all = a.submissions || [];
  const f = a.subFilter || "pending";
  const list = f === "all" ? all : all.filter((x) => x.status === f);
  const count = (st) => all.filter((x) => x.status === st).length;
  const filters = [
    ["pending", "待审核"],
    ["approved", "已通过"],
    ["rejected", "未通过"],
    ["all", "全部"],
  ];
  return `<div class="admin-panel">
    <div class="panel-head">
      <div><h3>投稿审核</h3><p>用户在模板库「上传模板」页提交的模板 · 通过后按 50–100 积分发放，积分立即到账</p></div>
      <div style="display:flex;gap:6px;flex-wrap:wrap">
        ${filters
          .map(
            ([k, label]) =>
              `<button type="button" class="btn btn-sm ${f === k ? "btn-dark" : "btn-ghost"}" onclick="setSubFilter('${k}')">${label} ${
                k === "all" ? all.length : count(k)
              }</button>`,
          )
          .join("")}
      </div>
    </div>
    ${
      !list.length
        ? `<div class="cr-empty">这里还没有${f === "pending" ? "待审核" : f === "approved" ? "已通过" : f === "rejected" ? "未通过" : ""}的投稿</div>`
        : list
            .map(
              (x) => `<div class="cr-sub" style="margin-bottom:14px">
        <div class="cr-sub-head">
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap"><strong>${esc(x.title)}</strong>${crStatusBadge(x.status)}</div>
          <span class="rp-head-hint">${esc(x.userEmail || "")}${x.userName ? `（${esc(x.userName)}）` : ""} · ${esc(fmtDateTime(x.createdAt))}</span>
        </div>
        ${
          x.contactName || x.contactEmail || x.contactPhone || x.contactWechat
            ? `<p class="cr-sub-meta cr-sub-contact"><b>投稿人：</b>${esc(x.contactName || "-")}${
                x.contactEmail ? ` · 邮箱 <a href="mailto:${esc(x.contactEmail)}">${esc(x.contactEmail)}</a>` : ""
              }${x.contactPhone ? ` · 电话 <a href="tel:${esc(x.contactPhone)}">${esc(x.contactPhone)}</a>` : ""}${
                x.contactWechat ? ` · 微信 <b>${esc(x.contactWechat)}</b>` : ""
              }${x.userEmail && x.userEmail !== x.contactEmail ? ` · 账号 ${esc(x.userEmail)}` : ""}</p>`
            : ""
        }
        <p class="cr-sub-meta">${x.points ? `期望积分 <b>${x.points}</b> · ` : ""}${esc(x.catName || x.cat || "未分类")} · ${x.items.length} 张图${x.ratio ? ` · ${esc(x.ratio)}` : ""}${x.tags && x.tags.length ? ` · #${x.tags.map(esc).join(" #")}` : ""}</p>
        ${x.cover ? `<div class="cr-sub-cover"><a href="${esc(mediaUrl(x.cover))}" target="_blank" rel="noopener"><img src="${esc(mediaUrl(x.cover))}" alt="封面图" loading="lazy"></a><span>封面图</span></div>` : ""}
        ${x.note ? `<p class="cr-sub-meta">补充说明：${esc(x.note)}</p>` : ""}
        ${x.status === "rejected" && x.rejectReason ? `<p class="cr-reject">驳回理由：${esc(x.rejectReason)}</p>` : ""}
        ${x.status === "approved" ? `<p class="cr-sub-meta">已发放 <b>${x.pointsAwarded}</b> 积分 · 审核人 ${esc(x.reviewedBy || "")}</p>` : ""}
        <div class="cr-sub-items">${(x.items || []).map((it) => `<a href="${esc(mediaUrl(it.image))}" target="_blank" rel="noopener"><img src="${esc(mediaUrl(it.image))}" alt="" loading="lazy"></a>`).join("")}</div>
        <details style="margin-top:10px">
          <summary style="cursor:pointer;font-size:12.5px;font-weight:600;color:var(--brand-dark)">展开查看每条图片与提示词</summary>
          <div style="display:flex;flex-direction:column;gap:10px;margin-top:10px">
            ${(x.items || [])
              .map(
                (it, i) => `<div style="border:1px solid var(--line);border-radius:12px;padding:10px;display:grid;grid-template-columns:88px minmax(0,1fr);gap:10px">
              <img src="${esc(mediaUrl(it.image))}" alt="" style="width:88px;height:88px;object-fit:cover;border-radius:8px" loading="lazy">
              <div style="min-width:0;font-size:12.5px;line-height:1.7">
                <div style="font-weight:700">${i + 1}. ${esc(it.title || "未命名")}</div>
                <div style="color:var(--ink-2);white-space:pre-wrap">中文：${esc(it.promptZh || "")}</div>
                ${it.promptEn ? `<div style="color:var(--muted);white-space:pre-wrap">英文：${esc(it.promptEn)}</div>` : ""}
              </div>
            </div>`,
              )
              .join("")}
          </div>
        </details>
        ${
          x.status === "pending"
            ? `<div class="sub-review-actions">
          <label class="field sub-points-field"><span>奖励积分（50–100）</span><input id="sub-points-${x.id}" type="number" min="50" max="100" step="5" value="80"></label>
          <button type="button" class="btn btn-primary btn-sm" onclick="adminApproveSub(${x.id})">通过并发积分</button>
          <input id="sub-reason-${x.id}" class="cr-reason-input" maxlength="300" placeholder="不通过理由（驳回时填）">
          <button type="button" class="btn btn-ghost btn-sm sub-reject-btn" onclick="adminRejectSub(${x.id})">驳回</button>
        </div>`
            : ""
        }
      </div>`,
            )
            .join("")
    }
  </div>`;
}
async function adminApproveSub(id) {
  const inp = $(`#sub-points-${id}`);
  const points = Number(inp && inp.value);
  if (!Number.isInteger(points) || points < 50 || points > 100) return toast("奖励积分需为 50–100 的整数", "err");
  if (state.admin.subBusy) return;
  state.admin.subBusy = true;
  try {
    await api("/api/admin/submissions/review", { method: "POST", body: { id, action: "approve", points } });
    toast(`已通过，已发放 ${points} 积分`, "ok");
    await adminReloadSubs();
  } catch (e) {
    toast(e.message, "err");
  } finally {
    state.admin.subBusy = false;
  }
}
async function adminRejectSub(id) {
  const inp = $(`#sub-reason-${id}`);
  const reason = String((inp && inp.value) || "").trim() || "内容不符合投稿要求，请完善后重新提交";
  if (state.admin.subBusy) return;
  state.admin.subBusy = true;
  try {
    await api("/api/admin/submissions/review", { method: "POST", body: { id, action: "reject", reason } });
    toast("已驳回", "ok");
    await adminReloadSubs();
  } catch (e) {
    toast(e.message, "err");
  } finally {
    state.admin.subBusy = false;
  }
}
async function adminReloadSubs() {
  if (!state.admin) return;
  const res = await api("/api/admin/submissions");
  state.admin.submissions = (res && res.submissions) || [];
  renderAdmin();
}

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
          <td class="mono" data-label="订单号">${esc(o.id)}</td>
          <td data-label="用户">${esc(o.email)}</td>
          <td data-label="商品">${esc(o.name)}</td>
          <td data-label="金额">¥${esc(o.price)}</td>
          <td data-label="状态">${statusBadge(o.status)}</td>
          <td class="muted" data-label="时间">${esc(o.time)}</td>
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
          <td data-label="用户"><div class="user-cell"><span class="user-ava">${esc(initial)}</span><div><strong>${esc(u.email)}${
            u.isAdmin ? ' <span class="tag tag-success">管理员</span>' : ""
          }</strong><small>ID #${u.id} · 最近更新 ${esc(u.updated || "—")}</small></div></div></td>
          <td class="muted" data-label="注册时间">${esc(u.created || "—")}</td>
          <td class="user-points" data-label="积分余额">${u.points}</td>
          <td data-label="会员">${u.forever ? '<span class="tag tag-dark">永久会员</span>' : '<span class="muted">普通用户</span>'}</td>
          <td data-label="密码">${u.hasPassword ? '<span class="status status-paid">已设置</span>' : '<span class="status status-pending">未设置</span>'}</td>
          <td data-label="解锁 / 收藏">${u.unlocks} / ${u.favs}</td>
          <td class="muted" data-label="有效登录">${u.sessions} 个会话</td>
          <td data-label="累计付费">${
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
    effectText: tplEffectText(t.effect),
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
  const ratioSel = $("#t-ratio") ? $("#t-ratio").value : "";
  const body = {
    title: $("#t-title").value.trim(),
    cat: $("#t-cat").value,
    ratio: ratioSel === "long" ? "9:16" : ratioSel,
    coverMotion: ratioSel === "long" ? "long" : "",
    tags: $("#t-tags").value.trim(),
    points,
    cover: $("#t-cover").value.trim(),
    effect: readTplEffect(),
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
          ratio: ratioSel === "long" ? "long" : body.ratio || catRecommendedRatio(body.cat),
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
    if (err.status === 401) return goLogin("/admin"), false;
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
    if (err.status === 401) return goLogin("/admin");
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
    if (err.status === 401) return goLogin("/admin"), false;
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
    if (err.status === 401) return goLogin("/admin");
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
          "LunaSol（域名 lunasol.work，以下简称“本平台”或“我们”）为设计师及创意工作者提供 AI 设计提示词模板的浏览、搜索、积分解锁、永久订阅、替换器（AI 精准替换、产品信息 AI 识别）、模板投稿、兑换码以及共创计划等服务。本平台由独立开发者 Luna 与 SolYoung 以个人身份共同创建并运营。",
          "本平台提供的是提示词文本与使用技巧，不提供 AI 图像或视频生成服务；你需自行在适配的第三方 AI 工具中使用提示词。使用「AI 精准替换」时，会将你提交的提示词与产品字段发送至本平台并转交第三方模型服务商处理，具体见《隐私政策》与《免责声明与第三方说明》。",
          "你注册、登录本平台，或购买积分包、开通永久订阅、解锁模板、使用兑换码、提交模板投稿、参与共创计划，即表示已阅读并同意本协议及《隐私政策》《退款说明》《免责声明与第三方说明》《共创计划推广协议》等规则。",
        ],
      },
      {
        h: "二、账号与登录",
        ps: [
          "本平台支持邮箱验证码登录与邮箱密码登录，未注册的邮箱需先完成注册。验证码 10 分钟内有效且仅可使用一次，请勿向他人泄露。",
          "设置或重置登录密码必须通过发送至邮箱的验证码验证邮箱归属；密码经加盐哈希后保存，本平台不保存明文密码。重置密码后，其他设备上的登录会话将自动失效。",
          "账号仅限你本人使用，不得出租、出借、转让或出售。因你保管不善导致验证码或密码泄露、账号被他人使用产生的损失，由你自行承担。",
          "你应确保登录邮箱真实有效，以便接收验证码、密码重置、订单与售后通知。",
          "未满 18 周岁的用户应在监护人同意和指导下使用本服务，并由监护人协助管理账号与消费。",
        ],
      },
      {
        h: "三、积分与永久订阅",
        list: [
          "积分包：档位与价格以站内「定价」页面展示为准，支付成功并经支付宝交易状态确认后到账。",
          "每个模板按所含图片与提示词数量单独设置解锁所需积分（标价见模板详情页），解锁时按该模板标价扣除；单个模板（整组提示词）解锁后在平台服务存续期间可重复查看。",
          "积分也可通过投稿审核奖励、兑换码兑换等非现金方式获得，使用规则与购买的积分相同；通过投稿奖励或兑换码获得的积分不涉及现金退款。",
          "积分自到账起长期有效；积分仅限在本平台内使用，不可提现、不可转让、不可兑换现金。平台如调整积分规则或有效期，会提前不少于 7 日在本页面或站内公告。",
          "「替换器」内的 AI 功能均需登录后使用：「AI 精准替换」提示词按账号统计，每日可免费使用 3 次，超出后每次消耗 5 积分（所有账号一致，管理员与永久会员同样按此规则计次扣分）；「产品信息 AI 识别」免费使用，不计次、不扣积分，但受全站每日服务总量保护。平台可调整免费次数、单次所需积分或相关规则并提前在页面或站内公告。",
          "同一账号通过「AI 精准替换」产生的积分扣除，除因平台故障未成功返回结果外，不因生成内容不符合预期而退还。",
          "永久订阅：价格以站内「定价」页面展示为准。“永久”指在 LunaSol 平台正常运营期间，一次开通后可解锁全站现有及后续新增模板，不限使用次数、不再另行收费。",
          "订单支付通过支付宝（含一人付收款服务）完成，支付结果以支付宝交易状态及本平台验签后的到账记录为准；未支付订单在支付入口有效期届满后失效，不影响重新下单。",
          "虚拟商品规则：积分、模板解锁与永久订阅属于即时交付的虚拟数字内容，退款规则以《退款说明》为准，购买前请确认套餐、价格与权益说明。",
        ],
      },
      {
        h: "四、使用规范",
        ps: [
          "购买或解锁后，你获得模板内容的非独占、不可转让的使用许可，可用于本人或所在团队的设计工作及商业项目（包括为你的客户制作设计稿）。",
          "未经本平台书面许可，不得实施以下行为：转售、出租、分享账号，或转售、分享模板本身（含整组示例图、提示词全文与使用技巧）；批量抓取、爬取、下载站内内容；在公开渠道完整发布、建立镜像站、资源站，或用于搭建相同或类似的模板库、课程素材与数据集；其他侵害本平台或他人合法权益的行为。",
          "违反上述约定的，本平台有权视情节采取警告、删除内容、限制功能、封禁账号等措施，已支付费用不予退还，并保留追究法律责任的权利。你对处理结果有异议的，可通过客服邮箱 solyoungwork@gmail.com 提起申诉。",
          "你不得利用本平台从事违法违规行为，包括但不限于生成或传播侵犯他人肖像、姓名、商标、著作权的内容，虚假宣传、伪造资质证件、仿冒品牌等；因你的使用行为产生的责任由你自行承担。",
          "「AI 精准替换」结果由第三方模型生成，可能存在遗漏、误替换或与原提示词不一致的情形，请在复制使用前逐项核对；因未核对替换结果而继续使用原品牌、原产品信息引发的侵权、合规或平台处罚风险，由使用者自行承担。",
        ],
      },
      {
        h: "五、知识产权",
        ps: [
          "本平台的页面设计、图标、文案及提示词模板的汇编与表达受相关法律保护。站内模板示例图由本平台使用 AI 工具生成并经我们筛选整理，仅作为提示词效果参考，用于学习、交流与个人研究；其著作权归属与保护范围以适用法律及所用 AI 工具服务条款为准，本平台不对 AI 生成图的独创性或权利归属作任何保证。",
          "AI 生成图片或视频的权属与使用规则，以你使用的第三方 AI 工具服务条款为准，本平台不主张对你生成作品的著作权；如果你将与本平台模板、示例图或在先作品实质性相似的内容用于商业用途，相关合规与授权责任由你自行承担。",
          "模板提示词是供你理解方法、替换成自己的产品信息后再使用的设计思路，请勿直接照搬示例图中的品牌名、产品、人物肖像、知名 IP 或他人作品元素；由此产生的侵权或不正当竞争风险由使用者自行承担。",
          "站内提到的 GPT、ChatGPT、Midjourney、Stable Diffusion、Gemini、即梦、淘宝、天猫、拼多多、小红书、抖音、Amazon、Shopee 等第三方工具或平台名称、标识归其各自权利人所有，本平台仅在说明适配性或规格时作指示性使用，与上述权利人不存在合作、授权或背书关系。",
          "如你认为站内内容侵犯了你的合法权益，请按《知识产权保护与侵权投诉指引》向我们提交投诉材料，我们会在核实后依法处理。",
        ],
      },
      {
        h: "六、免责声明",
        ps: [
          "AI 生成结果受工具版本、模型、随机种子等因素影响，本平台不保证提示词在任何工具或版本下均能达到特定效果。",
          "站内提供的提示词模板与示例图仅供参考，你需结合自己的产品信息与实际使用的 AI 工具调整后使用；因直接照搬模板或示例图产生的合规、授权及上架风险由使用者自行承担。",
          "因第三方 AI 工具停服、改版、故障，或不可抗力、网络中断、基础云服务异常导致的服务中断或效果差异，本平台不承担赔偿责任，但会尽力维护模板的可用性。",
          "「AI 精准替换」依赖第三方大模型服务，其结果仅供辅助编辑参考，不保证准确、完整或符合你的预期；因模型服务中断、限流、改版或结果偏差造成的损失，本平台不承担赔偿责任。",
          "在法律允许的范围内，本平台就相关订单对你承担的赔偿责任以你实际支付的金额为上限。更详细的说明见《免责声明与第三方说明》。",
        ],
      },
      {
        h: "七、协议变更与终止",
        ps: [
          "本平台可能根据业务调整或法律法规变化更新本协议，更新后的协议将在本页面公布并标注更新日期；涉及收费、用户权益或责任限制的重大变更，我们会提前不少于 7 日在本页面或站内显著位置公告。若你不同意变更内容，可停止使用本平台并申请注销账号。",
          "若本平台决定停止运营，将提前不少于 30 日在本页面及站内公告；对已购买但尚未消耗的积分或未到期的永久订阅权益，我们会按合理方案处理（如折算退款、权益迁移等）。",
          "你严重违反本协议或法律法规的，本平台有权中止或终止向你提供服务。",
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
        ps: [
          '运营主体：LunaSol（独立开发者 Luna 与 SolYoung 共同运营）。如对本协议有任何疑问，或需要账号、订单、发票/收款凭证相关协助，请联系：<a href="mailto:solyoungwork@gmail.com">solyoungwork@gmail.com</a>。',
        ],
      },
    ],
  },
  privacy: {
    title: "隐私政策",
    eyebrow: "个人信息保护",
    intro: "本政策说明你在使用 LunaSol（由独立开发者 Luna 与 SolYoung 共同运营，以下简称“我们”）时，我们如何收集、使用、存储、共享和保护你的个人信息。",
    sections: [
      {
        h: "一、我们收集的信息",
        list: [
          "账号信息：邮箱地址、昵称与头像（如你主动设置），用于账号登录、邮件通知与个人资料展示。",
          "验证码与登录安全信息：验证码哈希值、发送与校验时间、请求 IP 地址，以及登录密码的加盐哈希值（不可逆，不保存明文密码），用于身份验证、密码校验、频率限制与防刷风控。",
          "使用与交易信息：积分余额、解锁记录、收藏记录、订单号、商品名称、金额、支付状态、支付时间及支付宝交易号。",
          "替换器产品档案：你在「替换器」中填写的产品名称、品牌、规格、核心卖点、成分配料、产地等产品信息。替换器需登录后使用，这些信息保存到你的账号用于跨设备同步；只有在你主动点击「AI 精准替换」时，提示词与产品字段才会发送至本平台服务器并转交第三方模型服务商处理（见第四条）；不点击时提示词不会上传。",
          "产品图片（AI 识别）：你在新建或编辑产品时主动上传的产品包装或产品正面、侧面、背面照片，仅用于「产品信息 AI 识别」并返回识别出的产品文字信息；图片在本机压缩后发送至本平台服务器并转交第三方视觉模型服务商处理，不保存于我们的服务器或数据库，也不会用于其他用途，你可在提交前自行移除或不上传。",
          "投稿信息：你在「上传模板」页提交的模板标题、分类、比例、标签、补充说明、图片、中英文提示词，联系方式，审核状态及积分发放记录。",
          "共创计划信息：你申请加入共创计划时提交的真实姓名、联系邮箱、手机号、微信号、推广渠道（可多选）、粉丝或私域量级、主要平台账号或主页链接、推广方式、其他渠道说明、补充说明、支付宝账号与收款人姓名、收款二维码，以及邀请关系、邀请注册记录、佣金明细、月度结算与打款记录、管理员备注。向推广者展示邀请记录时，我们仅展示被邀请用户的昵称或脱敏邮箱；推广资料仅用于资格审核、运营沟通与风控，不公开展示。",
          "兑换码与 AI 使用记录：兑换码兑换所用的账号、时间与类型；AI 精准替换的每日使用次数（按账号统计）与积分扣除记录，以及 AI 功能的调用次数与请求 IP 地址，用于计次、计费、接口频率限制与安全风控。",
          "本地存储：登录会话令牌（ls_token）、模板目录缓存、平台偏好、待支付订单信息、替换器产品信息草稿、语言偏好，以及通过邀请链接访问时记录的邀请码（lunasol_ref_v1，保留 60 天）保存在你浏览器的 localStorage 中，用于保持登录状态、加快页面加载与注册时自动带入邀请码；我们不使用第三方广告 Cookie 或跨站追踪脚本。",
          "我们不会收集你的支付宝账号、银行卡号、支付密码等支付敏感信息，支付过程由支付宝及一人付按其隐私政策处理。",
        ],
      },
      {
        h: "二、信息的使用目的",
        ps: [
          "提供账号登录、积分结算、模板解锁、收藏与订单查询等核心功能；进行验证码发送频率限制、异常登录与交易风控；审核模板投稿并发放积分；核销兑换码；提供「AI 精准替换」并按次计费与限流；审核与结算共创计划佣金；处理侵权投诉、售后、争议；在法律法规允许范围内改进产品体验。",
          "我们不会出售你的个人信息，也不会将其用于本政策未载明的其他用途。",
        ],
      },
      {
        h: "三、存储与保护",
        ps: [
          "你的个人信息主要存储于我们使用的云服务：Cloudflare（Workers 计算、D1 数据库、KV 图片存储）与 GitHub Pages（页面托管），验证码邮件通过阿里云邮件推送发送，支付通过支付宝及其收款服务（一人付）完成。",
          "数据出境说明：Cloudflare 与 GitHub 的服务器位于中国境外（包括美国等），你的账号信息、订单信息、投稿内容及使用记录可能会被传输至境外并存储于境外服务器。我们在注册时通过勾选方式取得你对该等出境的单独同意；我们会要求境外接收方按本政策及适用法律保护你的个人信息。",
          "保存期限：账号信息在账号存续期间保存，注销后 30 日内删除或匿名化；交易与订单信息自交易完成之日起不少于 3 年（法律法规另有规定的从其规定）；网络日志不少于 6 个月；验证码 10 分钟后失效，登录会话默认 30 天后失效且服务端仅保存令牌哈希；投稿内容除法律法规要求或为处理争议所必需外，在合理期限内删除或匿名化。",
          "我们采取 HTTPS 传输、令牌哈希存储、接口鉴权与频率限制等措施保护数据安全，但互联网环境不存在绝对安全，请妥善保管验证码与登录设备。",
        ],
      },
      {
        h: "四、信息共享与披露",
        ps: [
          "为完成支付、邮件送达与基础托管，我们会在必要范围内由支付宝、一人付（opcpay）、阿里云、Cloudflare、GitHub 等第三方按其隐私政策处理相关数据；除法律法规要求或为保护用户与公众安全外，我们不会向其他第三方提供你的个人信息。",
          "「AI 精准替换」：仅在你主动使用该功能时，我们会把你提交的提示词与产品字段发送给第三方模型服务商 DeepSeek（杭州深度求索人工智能基础技术研究有限公司，服务器位于中国境内）或本平台接入的其他大模型服务用于生成本次替换结果；请求不包含你的邮箱、昵称等账号身份信息，相关数据不会被我们或该服务商用于其他用途。",
          "「产品信息 AI 识别」：仅在你主动上传产品图片并点击识别时，我们会把你上传的产品图片发送给第三方视觉模型服务（Cloudflare Workers AI 等，服务器可能位于中国境外）用于识别图片上的产品文字信息；请求不包含你的邮箱、昵称等账号身份信息，图片不会被我们保存或用于其他用途。",
          "若发生合并、分立或资产转让，我们会要求承继方继续受本政策约束，否则将重新取得你的同意。",
        ],
      },
      {
        h: "五、你的权利",
        ps: [
          '你可以通过客服邮箱 solyoungwork@gmail.com 联系我们，行使以下权利：查询或复制你的个人信息；更正、补充不准确的信息；删除个人信息；撤回同意；注销账号。我们将在核实身份后 15 个工作日内处理。',
          '注销账号后，你的积分、解锁记录、永久会员权益及投稿内容将无法恢复；除法律法规另有规定或为处理争议所必需外，我们将删除或匿名化处理你的个人信息。撤回同意不影响此前基于你的同意已进行的处理。联系方式：<a href="mailto:solyoungwork@gmail.com">solyoungwork@gmail.com</a>。',
        ],
      },
      {
        h: "六、未成年人保护",
        ps: [
          "本服务面向成年设计师与创意工作者。未满 18 周岁的未成年人应在监护人同意和指导下使用本服务；我们不会主动收集未满 14 周岁儿童的个人信息，如发现误收集将尽快删除。未成年人的充值或购买行为，监护人可按《退款说明》联系我们处理。",
        ],
      },
      {
        h: "七、政策更新",
        ps: [
          "我们可能适时更新本政策，更新版本将在本页面发布并标注更新日期；重大变更我们会提前不少于 7 日在本页面或站内显著位置公告。若你在更新后继续使用本服务，视为接受更新后的政策。",
        ],
      },
      {
        h: "八、联系我们",
        ps: [
          '运营主体：LunaSol（独立开发者 Luna 与 SolYoung 共同运营）。个人信息保护相关咨询、投诉或权利行使，请联系：<a href="mailto:solyoungwork@gmail.com">solyoungwork@gmail.com</a>。',
        ],
      },
    ],
  },
  refund: {
    title: "退款说明",
    eyebrow: "售后政策",
    intro: "LunaSol 提供虚拟数字内容，积分、模板解锁与永久订阅一经到账即不支持退款，请在购买前确认套餐、价格与权益说明。",
    sections: [
      {
        h: "一、虚拟内容说明",
        ps: [
          "本平台提供的是虚拟数字内容（积分、模板解锁权限与永久订阅权限），通过邮箱账号交付，一经到账、解锁或开通即可使用。虚拟商品具有即时交付、可复制的特性，依据《消费者权益保护法》关于数字化商品不适用七日无理由退货的规定，所有已完成交付的订单均不支持退款。",
          "你在支付页面完成支付，即视为已阅读并确认上述虚拟商品退款规则。",
        ],
      },
      {
        h: "二、不支持退款的情形",
        list: [
          "积分已到账、模板已解锁或永久订阅已开通后，因个人原因（如买错套餐、重复购买、不再需要、AI 生成效果不符合预期等）申请退款，均不支持退款。",
          "因违反《用户协议》被限制或封禁账号。",
          "「AI 精准替换」成功生成结果后扣除的积分属于已消耗的虚拟服务，不支持退还；通过投稿奖励、兑换码等非现金方式获得的积分本身不涉及退款。",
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
          "以上情形请及时联系我们核实，我们会优先补发对应权益；经核实确为重复扣款或未到账的，将在 3–7 个工作日内按原支付路径退回异常款项。",
        ],
      },
      {
        h: "四、未成年人退款",
        ps: [
          "未满 18 周岁的未成年人未经监护人同意进行的充值或购买，监护人可通过客服邮箱 solyoungwork@gmail.com 提交监护人身份证明、监护关系证明及订单信息（订单号、支付时间、支付宝交易号），我们核实后将按原支付路径退回相应款项。",
        ],
      },
      {
        h: "五、联系方式",
        ps: [
          '请使用登录邮箱发送邮件至 <a href="mailto:solyoungwork@gmail.com">solyoungwork@gmail.com</a>，注明订单号、支付时间、支付宝交易号并附支付凭证截图，我们会在核实后尽快处理。',
        ],
      },
      {
        h: "六、订单与支付说明",
        ps: [
          "支付页面有效期为 30 分钟，超时未支付的订单无法继续支付，不影响你重新下单；待支付订单不会扣款。",
          "如遇支付问题，请保留订单号并及时联系客服，我们会协助核查支付宝交易状态。",
        ],
      },
    ],
  },
  disclaimer: {
    title: "免责声明与第三方说明",
    eyebrow: "使用说明与免责",
    intro: "使用 LunaSol 的模板与示例图前，请先了解以下服务性质、AI 生成内容与第三方商标说明。",
    sections: [
      {
        h: "一、服务性质",
        ps: [
          "本平台仅提供 AI 设计提示词模板、使用技巧与示例参考图，不提供 AI 图像或视频生成服务，也不代理、不代表任何第三方 AI 工具。你使用第三方工具生成内容，需遵守该工具的服务条款并自行承担相应费用与责任。",
        ],
      },
      {
        h: "二、AI 生成效果",
        ps: [
          "AI 生成结果受工具版本、模型、参数、随机种子、素材质量等因素影响，本平台不保证使用模板能达到与示例图相同的效果，也不保证生成结果可注册、可商用、可上架或能通过任何平台审核。",
        ],
      },
      {
        h: "三、AI 生成内容标识与责任",
        ps: [
          "如果你将 AI 生成内容发布到网站、电商平台或社交平台，请按《人工智能生成合成内容标识办法》等规定及平台规则主动进行标识。生成内容的权属、标识与合规责任以你所使用的第三方工具条款及适用法律为准。",
        ],
      },
      {
        h: "四、示例图说明",
        ps: [
          "站内示例图由我们使用 AI 工具生成或整理，仅用于展示版式与提示词效果参考。示例图中出现的品牌名、商品、人物、字体等仅为演示元素，不构成任何授权或背书；使用前请替换为你自己的合法产品与素材。",
        ],
      },
      {
        h: "五、第三方商标声明",
        ps: [
          "GPT、ChatGPT、OpenAI、Midjourney、Stable Diffusion、Gemini、即梦、淘宝、天猫、拼多多、小红书、抖音、Amazon、Shopee 等名称、商标与标识均归其各自权利人所有。本平台仅在说明工具适配性或平台规格时作指示性使用，与上述权利人不存在关联、合作、授权或背书关系。",
        ],
      },
      {
        h: "六、使用限制",
        ps: [
          "禁止将本平台模板或提示词用于违法违规、虚假宣传、侵犯他人合法权益（肖像权、姓名权、商标权、著作权、商业秘密等）、仿冒品牌或资质证件、制作违法有害内容等用途。由此产生的全部责任由使用者自行承担，本平台有权停止服务并配合主管机关处理。",
        ],
      },
      {
        h: "七、责任限制",
        ps: [
          "站内模板与说明仅供参考，因直接照搬或未结合实际调整而造成的合规、上架、侵权风险由使用者自行承担。在法律允许的范围内，本平台就相关订单承担的赔偿责任以你实际支付的金额为上限。",
        ],
      },
      {
        h: "八、替换器与 AI 精准替换",
        ps: [
          "「替换器」提供「AI 精准替换」与「产品信息 AI 识别」，均需登录后使用：借助第三方大模型定位并替换品牌、产品信息、规格等字段，或从你上传的产品图片中识别产品名称、品牌、规格、成分配料、产地等信息并自动填入产品档案。「AI 精准替换」每日可免费使用 3 次，超出后每次消耗 5 积分，所有账号一致；「产品信息 AI 识别」免费使用，不计次、不扣积分。具体以替换器页面展示为准。",
          "AI 精准替换与产品信息 AI 识别的结果均由模型自动生成，可能存在漏改、误替换、识别错误、格式变化或原图文字排版不一致的情况；产品信息（尤其是成分、配料、产地、保质期、许可证号、条形码等）请以产品实物包装与官方标注为准，核对无误后再保存使用。因模型识别错误、第三方模型服务中断、限流、改版或结果偏差造成的损失，本平台不承担赔偿责任。",
        ],
      },
    ],
  },
  contribution: {
    title: "投稿与授权协议",
    eyebrow: "投稿规则",
    intro: "你在「上传模板」页面提交模板投稿，即表示你已阅读并同意本协议全部内容。",
    sections: [
      {
        h: "一、原创与权利保证",
        list: [
          "投稿内容（图片、中英文提示词、说明等）必须为本人原创或已取得完整授权，不得包含他人作品、水印、品牌 Logo、明星或他人肖像、未授权字体等第三方权利内容。",
          "如投稿包含 AI 生成图片，你应保证有权使用并遵守相关法律法规与所用工具的服务条款；对外发布时请依法进行 AI 生成内容标识。",
          "投稿内容不得违法违规、侵犯他人权益、含有虚假宣传或违反公序良俗的信息。",
        ],
      },
      {
        h: "二、授权范围",
        ps: [
          "你保留投稿作品的署名权，我们会尽量在模板页面注明作者昵称。",
          "你授予 LunaSol 非独占、免费、可在全球范围内使用、复制、编辑、整理、展示、打包销售、宣传推广及为展示效果进行必要修改的许可，许可期限为平台服务存续期间及之后为存档目的所需期间。我们可将投稿用于站内模板销售、落地页与推广素材。",
          "为免歧义，你仍可自行在其他平台展示或使用你的投稿，但不得授权他人转售与 LunaSol 相同或实质相同的整组模板。",
        ],
      },
      {
        h: "三、审核与积分奖励",
        list: [
          "所有投稿均需人工审核，审核标准包括原创性、图片质量、提示词完整度与实用性。",
          "审核通过后按整组质量与完整度发放 50–100 积分到你的账号；积分不可提现、不可转让、不可兑换现金，可用于解锁站内模板或使用 AI 精准替换等站内消耗，使用规则见《用户协议》。",
          "我们可能调整审核标准与积分档位，调整会提前在投稿页或站内公告；审核不通过的投稿不发放积分，你可根据提示修改后重新提交。",
        ],
      },
      {
        h: "四、下架与侵权处理",
        list: [
          "我们有权对不符合规范或存在侵权风险的投稿不予展示、下架或删除，并视情节暂停你的投稿资格。",
          "如第三方按《知识产权保护与侵权投诉指引》对你投稿的内容进行有效投诉，我们可能先行下架并通知你；你可在收到通知后 7 个工作日内提交不侵权证明或授权文件进行申诉。",
          "你可通过客服邮箱 solyoungwork@gmail.com 申请下架自己的投稿，我们在核实后 7 个工作日内停止展示；已发生的授权及已解锁/已购买用户的使用权不受影响。",
        ],
      },
      {
        h: "五、违约责任",
        ps: [
          "因你的投稿侵犯第三方权利或违反本协议，导致我们遭受索赔、处罚或其他损失的，你应承担相应赔偿责任并配合处理相关争议。",
        ],
      },
      {
        h: "六、其他",
        ps: [
          '本协议是《用户协议》的组成部分；不一致的，以本协议中关于投稿的约定为准；本协议的适用法律与争议解决方式同《用户协议》。如对投稿规则有疑问，请联系：<a href="mailto:solyoungwork@gmail.com">solyoungwork@gmail.com</a>。',
        ],
      },
    ],
  },
  ip: {
    title: "知识产权保护与侵权投诉指引",
    eyebrow: "权利保护",
    intro: "如果你认为站内内容侵犯了你的合法权益，请按本指引提交投诉材料，我们会依法及时处理。",
    sections: [
      {
        h: "一、适用范围",
        ps: [
          "如你认为 LunaSol 站内的模板、示例图、提示词、页面文案或图标侵犯了你的著作权、商标权、肖像权等合法权益，可按本指引向我们投诉。",
        ],
      },
      {
        h: "二、投诉渠道",
        ps: [
          '请发送邮件至 <a href="mailto:solyoungwork@gmail.com">solyoungwork@gmail.com</a>，邮件标题注明“侵权投诉”。',
        ],
      },
      {
        h: "三、投诉需提供的材料",
        list: [
          "权利人身份证明（个人身份证件或企业营业执照，可隐去与投诉无关的信息）；如委托他人投诉，请附授权委托书及受托人身份证明。",
          "权属证明（著作权登记证书、原始工程文件、首次发表或创作记录、商标注册证等）。",
          "被投诉内容的具体位置（模板名称/编号/链接/截图）以及侵权事实与理由的说明。",
          "你的联系方式（邮箱、电话），以便我们反馈处理结果。",
          "真实性声明：你保证投诉内容真实、准确，并愿意对虚假投诉或恶意投诉承担相应法律责任。",
        ],
      },
      {
        h: "四、处理流程与时限",
        list: [
          "我们在收到完整材料后 1 个工作日内确认受理；材料不完整的会通知你补充。",
          "经核实后 7 个工作日内采取相应处理措施（包括删除、下架、断开链接等），并通知投诉人与被投诉人；情况紧急或侵权明显的，我们可能先行下架。",
        ],
      },
      {
        h: "五、被投诉方申诉",
        ps: [
          "被投诉方可在收到通知后 7 个工作日内提交不侵权说明或授权证明，我们复核后将恢复展示或维持原处理。对反复侵权或恶意投诉的账号，我们有权暂停其投稿或使用资格。",
        ],
      },
      {
        h: "六、对购买用户的授权说明",
        ps: [
          "已解锁模板的用户可依《用户协议》约定在授权范围内使用模板内容，但不得转售、批量分发、公开分享或用于搭建相同或类似的模板库。",
        ],
      },
      {
        h: "七、联系方式",
        ps: [
          '运营主体：LunaSol（独立开发者 Luna 与 SolYoung 共同运营）。侵权投诉与权利保护相关事宜，请联系：<a href="mailto:solyoungwork@gmail.com">solyoungwork@gmail.com</a>。',
        ],
      },
    ],
  },
  "advocate-terms": {
    title: "共创计划推广协议",
    eyebrow: "Advocate Program",
    intro: "欢迎加入 LunaSol 共创计划（Advocate Program）。提交开通资料或参与推广，即表示你已阅读并同意本协议全部内容。",
    sections: [
      {
        h: "一、计划说明与开通条件",
        ps: [
          "共创计划是 LunaSol 的推广返佣机制：所有共创伙伴统一执行 50% 返佣比例（被邀请用户付费订单实付金额的 50%），入驻即享同一档位。",
          "你的专属邀请链接形式为 https://lunasol.work/你的邀请码（例如 https://lunasol.work/E86XMP），也可直接向对方提供 6 位邀请码；旧版带 ?ref= 参数的链接继续有效。",
          "开通需为已注册账号，并在共创计划页面如实填写：姓名、联系邮箱、手机号或微信号（至少一项）、推广渠道（小红书 / 抖音 / 视频号 / 公众号 / B 站 / 微博 / 知乎 / 微信群与朋友圈 / 电商商家与社群 / 其他）、粉丝或私域量级、主要平台账号或主页链接、推广方式、支付宝账号与收款人姓名等资料；平台有权对资料异常、信息不实或存在违规记录的申请进行审核、拒绝、暂停结算或取消资格。",
        ],
      },
      {
        h: "二、邀请与绑定规则",
        list: [
          "被邀请的新用户须在注册时填写你的邀请码（或通过你的邀请链接自动带入），绑定后永久归属该邀请人，不可更改或转绑；已有账号不能补绑邀请关系。",
          "每位被邀请用户仅能绑定一个邀请人；禁止使用自己的邀请码、同人多账号自邀、虚假身份注册等行为。",
          "邀请码仅限本人分享使用，不得在未经授权的渠道批量投放或冒充平台官方发放。",
        ],
      },
      {
        h: "三、有效成交与佣金计算",
        list: [
          "有效成交用户：通过你的邀请码注册，并产生至少一笔已支付订单的用户；仅注册未付费不计入。订单后续发生退款、撤销或拒付的，该订单不再计入有效成交与佣金。",
          "佣金订单范围：被邀请用户的积分充值订单与永久订阅订单；佣金基数为订单实付金额。被邀请用户用积分解锁模板属于站内积分的正常消耗，不再重复计佣。",
          "佣金统一按 50% 计算：佣金额 = 订单实付金额 × 50%，按分向下取整；所有共创伙伴比例一致。",
          "同一笔订单只计算一次佣金。",
        ],
      },
      {
        h: "四、推广资料与信息更新",
        list: [
          "你在开通时提交的推广渠道、量级、平台账号、推广方式等信息用于资格审核、运营沟通与风控参考；资料变化时请及时在共创计划页面修改。",
          "平台有权对你提交的推广资料进行核验，包括要求补充渠道截图、账号后台数据等；拒绝配合或资料明显不实的，平台可暂停或取消共创计划资格。",
          "平台对优秀推广案例、榜单或活动进行展示时，会以共创伙伴昵称或脱敏方式展示，不公开你的手机号、微信号、支付宝账号等联系方式与收款信息。",
        ],
      },
      {
        h: "五、结算与打款",
        list: [
          "结算周期：每月月底结算上一个自然月（按北京时间归属）的佣金，售后退款窗口期内的订单在退款后按本协议扣回。",
          "上期未结清的待结算佣金（含已结算订单退款产生的负向扣回）会滚入后续结算期一并计算；某月净额为负时不在当月生成结算单，继续留待后续佣金冲抵。",
          "打款方式：通过支付宝转账至你在共创计划中填写的支付宝账号（需与收款人姓名一致）；平台在结算单生成后按流程完成打款，并在页面更新结算状态。",
          "请确保收款信息真实、准确、有效；因信息错误、账号风控等原因导致打款失败或延迟的，平台将通过你填写的联系方式联系更正后补付。",
          "佣金涉及的个人所得税等税费，由你按国家法律法规自行申报与承担；如平台依法负有代扣代缴义务，将按规定处理。",
        ],
      },
      {
        h: "六、退款与扣回",
        list: [
          "被邀请用户的订单发生退款、撤销或拒付的，对应佣金不再结算：尚未结算的佣金作废；已结算的佣金在后续月份的佣金中扣回。",
          "恶意利用退款规则套取佣金的，平台有权取消相关佣金、冻结账户并取消共创计划资格。",
        ],
      },
      {
        h: "七、行为规范与风控",
        list: [
          "自邀、批量刷注册、虚假订单、恶意退款、机器批量操作等异常行为产生的订单不计有效成交、不计佣金；平台有权清除对应有效用户记录、冻结佣金并取消共创计划资格，已结算的违规佣金有权追回。",
          "推广时应遵守法律法规及各平台规则，不得虚假宣传、承诺收益、误导用户，不得以 LunaSol 官方名义开展未经授权的活动。",
          "因你的推广行为引发的第三方投诉、纠纷或行政处罚，由你自行承担责任；给平台造成损失的，平台有权追偿。",
        ],
      },
      {
        h: "八、信息与隐私",
        ps: [
          "你填写的联系方式、推广资料与收款信息仅用于资格审核、结算打款、运营沟通与必要联系，不会公开展示；共创计划页面展示邀请记录时，对被邀请用户的信息进行脱敏处理。相关信息的收集与处理适用《隐私政策》。",
        ],
      },
      {
        h: "九、协议变更与终止",
        list: [
          "平台可根据运营情况调整佣金比例、结算规则或权益内容，调整前会在共创计划页面或站内公告中提前公示，公示期满后生效。",
          "你可在个人中心停止参与共创计划或申请退出；退出后不再产生新佣金，退出前已产生的待结算佣金按本协议结算（违规被取消资格的除外）。",
          "平台有权对严重违规、长期无有效推广行为或存在风险的账号暂停或终止共创计划资格，并保留追究相应责任的权利。因违规被取消资格的，整改后可联系客服申请恢复；平台核实后恢复资格的，自恢复之时起重新产生新佣金并参与结算，恢复前已作废或已扣回的佣金不予补发。",
        ],
      },
      {
        h: "十、联系我们",
        ps: [
          '如对佣金结算、打款进度或本协议有疑问，请联系 <a href="mailto:solyoungwork@gmail.com">solyoungwork@gmail.com</a>。运营主体：LunaSol（由 Luna 与 SolYoung 个人运营）。',
        ],
      },
    ],
  },
};

/* ---------------- 关于我们 ---------------- */

// 关于我们：和《用户协议》同一个文档页版式，少字、统一字号与颜色
function aboutPage() {
  const doc = ABOUT_PAGE;
  setTitle(doc.title);
  state.routeSeq++;
  $("#app").innerHTML = `<article class="doc-page">
    <a class="doc-back" href="/">${ico("chev")} 返回首页</a>
    <header class="doc-head">
      <h1>${esc(doc.title)}</h1>
      <p class="doc-meta">${esc(doc.intro)}</p>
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
const ABOUT_PAGE = {
  title: "关于我们",
  eyebrow: "关于 LunaSol",
  intro: "LunaSol 不是提示词商店，而是中国电商的已验证整组模板库：每一套都由我们选品、跑图、复核，替换成你的产品信息后就能直接出图。",
  sections: [
    {
      h: "一、我们做什么",
      list: [
        "只做中国电商设计场景：主图、详情页、海报、包装与产品精修，按淘宝、拼多多、小红书的常用尺寸、节日节点和中文卖点排版来做。",
        "卖整组，不卖单条词：一组图配一条中文和英文提示词，附统一的使用技巧，品牌位与卖点位置写清楚，把产品信息替换成你的再生成。",
        "宁缺毋滥，亲自验证：每套上架前都由我们自己跑图、复核，写明实测模型、版本与失败边界；分类不追数量，只留真正测过、真的能用的。",
        "低门槛，买断不订阅：单套只需几元，一次买断即可永久解锁全站；不按月订阅，也不为生成次数焦虑。",
      ],
    },
    {
      h: "二、我们的故事",
      ps: [
        "LunaSol 从一个很具体的场景开始：身边太多做电商的人——店主、运营、刚入行的设计师——每天被主图、详情页、活动海报追着跑。他们不缺想法，也不缺工具，缺的是一套「拿来就能改、改完就能上架」的完整方案。",
        "Luna 做了近 5 年产品设计，习惯把「好看」拆成能复用的结构；Solyoung 做了近 5 年新媒体运营，知道用户为什么会停下来、为什么会下单。我们把各自的经验合在一起：先选场景，再自己跑图，换一个产品重新复测，最后把提示词、使用技巧和踩过的坑一起写清楚。",
        "名字里的 Luna 与 Sol 也藏着我们两个人：夜里想清楚方向，白天把图做出来——这也是我们想交给你的东西：少一点试错，多一点确定。",
      ],
    },
    {
      h: "三、创始人",
      list: [
        "<b>Luna · 产品设计</b>｜联合创始人，负责选品审美、提示词结构与整组模板的跑图验证；近 5 年产品设计经验，习惯把每一个「好看」背后的原因想明白。",
        "<b>Solyoung · 新媒体运营</b>｜联合创始人，负责产品体验、内容表达与用户沟通；近 5 年新媒体运营经验，长期和内容、用户、增长打交道。",
      ],
    },
    {
      h: "四、接下来的计划",
      ps: [
        "现在的 LunaSol 先把已验证的整组模板做好：每一套都照着做出过图，换你的产品信息就能用。接下来，我们会把同一套标准接进生成流程——上传你的产品图，选一套模板，直接拿到整套能上架的图。在那天到来之前，我们先把今天能交付的每一步做扎实。",
      ],
    },
    {
      h: "五、运营主体",
      ps: [
        "LunaSol 目前由 <b>Luna</b> 与 <b>SolYoung</b> 两名创始人以个人身份共同创建与运营，未以公司名义开展经营；没有第三方平台代管账号与订单，所有收费、售后、发票/收款凭证与投诉均由我们本人通过官方邮箱处理。",
        '站内规则文档：<a href="/terms">《用户协议》</a>、<a href="/privacy">《隐私政策》</a>、<a href="/refund">《退款说明》</a>、<a href="/disclaimer">《免责声明与第三方说明》</a>、<a href="/contribution">《投稿与授权协议》</a>、<a href="/ip">《知识产权保护与侵权投诉指引》</a>。',
      ],
    },
    {
      h: "六、联系我们",
      ps: [
        '有想法或建议，或需要订单、发票/收款凭证、账号注销等协助，欢迎发邮件至 <a href="mailto:solyoungwork@gmail.com">solyoungwork@gmail.com</a>，我们通常会在 1–2 个工作日内回复。',
      ],
    },
  ],
};

function legalPage(key) {
  const doc = LEGAL_PAGES[key];
  if (!doc) return navigate("/");
  setTitle(doc.title);
  state.routeSeq++;
  $("#app").innerHTML = `<article class="doc-page">
    <a class="doc-back" href="/">${ico("chev")} 返回首页</a>
    <header class="doc-head">
      <h1>${esc(doc.title)}</h1>
      <p class="doc-meta">${esc(doc.intro)}</p>
      <p class="doc-updated">最后更新与生效日期：2026 年 12 月 29 日</p>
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

/* ================= 替换器：把产品信息一次存好，任何提示词由 AI 精准替换 ================= */
const RP_KEY = "lunasol_products_v1";
const RP_ACTIVE_KEY = "lunasol_products_active";
// 产品档案字段（也是提示词占位符的识别目标）；「关键词替换」单独作为兜底规则，不参与占位识别
const RP_FORM_FIELDS = [
  { label: "品牌", ph: "如：山野记" },
  { label: "规格", ph: "如：500g × 4 盒" },
  { label: "核心卖点", ph: "如：六年根、礼盒装、可溯源" },
  { label: "包装材质", ph: "如：烫金礼盒 + 植绒内衬" },
  { label: "主色", ph: "如：珊瑚红" },
  { label: "目标人群", ph: "如：25–45 岁送礼人群" },
  { label: "场景", ph: "如：春节送礼 / 高端滋补" },
  { label: "价格", ph: "如：礼盒装 398 元" },
  // 以下是更细的产品信息：提示词里写得越具体，普通替换越准确
  { label: "产品类型", ph: "如：养生茶礼盒 / 胶原蛋白饮" },
  { label: "包装形态", ph: "如：抽屉礼盒 / 独立小袋 / 罐装" },
  { label: "产品形态", ph: "如：条状小袋 / 圆形瓶装 / 固体块" },
  { label: "口味口感", ph: "如：清润回甘、焦糖坚果香" },
  { label: "成分功效", ph: "如：人参黄精、0 添加蔗糖、熬夜养气" },
  { label: "产地溯源", ph: "如：长白山 6 年生、道地原产" },
  { label: "使用方式", ph: "如：每日 1 袋，热水冲泡 3 分钟" },
  { label: "人群禁忌", ph: "如：孕妇与婴幼儿不建议食用" },
  { label: "品牌英文", ph: "如：SHANYE（选填）" },
  { label: "专属文案", ph: "如：重点标语 / 首页钩子 / 节日祝福（会出现在提示词文案空位）" },
  { label: "不想要", ph: "如：生图时不想出现的元素：人脸 / 塑料感 / 文字乱码" },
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
  产品类型: ["产品类型", "品类", "类目", "商品类型", "product type", "category"],
  包装形态: ["包装形态", "包装形式", "包装方式", "内包装", "外包装", "盒型", "袋型", "瓶型", "package form", "packaging"],
  产品形态: ["产品形态", "产品形状", "形态", "形状", "条状", "颗粒", "液体", "固体", "凝胶", "form", "shape"],
  口味口感: ["口味口感", "口感", "口味", "味道", "风味", "香气", "taste", "flavor"],
  成分功效: ["成分功效", "成分", "配料", "功效", "作用", "特点", "特性", "ingredient", "benefit", "function"],
  产地溯源: ["产地溯源", "产地", "原产地", "产区", "溯源", "来源", "origin", "source"],
  使用方式: ["使用方式", "用法", "吃法", "食用方法", "冲泡方式", "冲泡", "用量", "usage", "how to use"],
  人群禁忌: ["人群禁忌", "禁忌", "不适宜人群", "注意事项", "慎用", "warning", "caution"],
  品牌英文: ["品牌英文", "英文品牌", "英文名", "英文副名", "english brand"],
  专属文案: ["专属文案", "文案", "标语", "slogan", "广告语", "主标题", "副标题", "钩子文案", "活动标题", "卖点文案", "文案1", "文案2", "文案3", "文案4", "文案5"],
  不想要: ["不想要", "不要出现", "禁用", "排除项", "避免", "不要", "negative"],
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
      autoRun: false,
      cloud: "",
      aiQuota: null,
      aiFaceQuota: null,
      aiRecLoading: false,
      aiLoading: false,
      aiChanges: [],
      aiSource: "",
      aiModel: "",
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
const RP_VALUE_STOP_CHAR = /[，,、；;。\n\r\]】）}]/;
const RP_VALUE_BAD = /(?:替换|改成|改为|换成|填写|填入|保留|上传|不要|示例|例如)/;
const RP_BRACKET_PAIRS = { "[": "]", "【": "】", "（": "）", "(": ")", "{": "}" };
// 同一个字符既可能开括号也可能当闭括号（如「】」出现在「[品牌】」），所以用 code 判断显式括号
const RP_OPEN_CHARS = new Set(["[", "【", "（", "(", "{"]);
function rpIsOpenBracket(ch) {
  return RP_OPEN_CHARS.has(ch);
}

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
  if (close && !sep) {
    const closeIdx = text.indexOf(close, p + 1);
    if (closeIdx > p && closeIdx - p <= 44) {
      const inner = text.slice(p + 1, closeIdx);
      // 括号里带冒号的「标签：旧值」写法（如【品类：旧茶礼盒】），只替换冒号后的值
      const ci = inner.search(/[:：]/);
      if (ci > 0) {
        const pre = rpMatchField(inner.slice(0, ci), customLabels);
        if (pre && inner.trim()) {
          const tailRaw = inner.slice(ci + 1);
          const tv = tailRaw.trim().split(/[，,、；;/|｜]/)[0].trim();
          if (tv.length > 30) return null;
          if (!tv) {
            // 【包装：】冒号后为空：把冒号后当待填位置
            const ins = p + 1 + ci + 1;
            return { end: closeIdx + 1, matches: [{ start: ins, end: ins, mode: "insert", field: pre, raw: "", slotIndex: 0, slotCount: 1 }] };
          }
          if (tv.length <= 30 && !RP_VALUE_BAD.test(tv) && !rpMatchField(tv, customLabels)) {
            const lead = tailRaw.indexOf(tv);
            const vs = p + 1 + ci + 1 + lead;
            return { end: closeIdx + 1, matches: [{ start: vs, end: vs + tv.length, mode: "value", field: pre, raw: tv }] };
          }
        }
        return null;
      }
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
  // 1.1) 全角/半角括号里的旧值：只有对应的产品字段有值时，才把括号内容当成「旧值」替换（如【人脸】→ 你的禁用项）。
  //      不盲改所有括号，避免把说明性文字改掉；只在值长度较短、无句读时处理。
  // 1.5) 自由文案类占位：【早上好】【新鲜】这类没有字段名、也不是标签的空括号——按先后顺序对应产品档案里的「专属文案」
  //      如果提示词里没有任何「专属文案」相关标签，才把这类未知括号当作文案处理，避免误伤 [参考图]、[尺寸] 等说明
  const hasCopyLabel = /(专属文案|钩子文案|标语|广告语|slogan|主标题|副标题|活动标题|卖点文案|卖点词|文案[0-9一二三四五六七八九十])/i.test(text);
  if (hasCopyLabel) {
    const bracketRe = /\[\s*([^\[\]\n]{1,12}?)\s*\]|【\s*([^【】\n]{1,12}?)\s*】|\{\{\s*([^{}\n]{1,12}?)\s*\}\}|\{\s*([^{}\n]{1,12}?)\s*\}/g;
    const copySlots = [];
    let cm;
    while ((cm = bracketRe.exec(text))) {
      const inner = String(cm[1] != null ? cm[1] : cm[2] != null ? cm[2] : cm[3] != null ? cm[3] : cm[4] || "").trim();
      if (!inner) continue;
      // 已被字段匹配的跳过
      if (rpMatchField(inner, customLabels)) continue;
      if (items.some((it) => cm.index >= it.start && cm.index < it.end)) continue;
      if (!/[\u4e00-\u9fa5]/.test(inner)) continue;
      if (/[:：]/.test(inner)) continue;
      copySlots.push({ start: cm.index, end: cm.index + cm[0].length, raw: cm[0] });
    }
    copySlots.forEach((cs, i) => {
      items.push({
        start: cs.start,
        end: cs.end,
        mode: "slot",
        field: "专属文案",
        raw: cs.raw,
        slotIndex: i,
        slotCount: copySlots.length,
      });
    });
  }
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
  // 统计未被识别的空括号占位（如 []、【】、( )），提示用户手动处理
  const plainOut = segs.map((x) => x.text).join("");
  const unknownEmpty = (plainOut.match(/\[\s*\]|【\s*】|\(\s*\)|（\s*）/g) || []).length;
  return { segs, missing, used, unknownEmpty };
}
function rpSegHtml(segs) {
  return (segs || []).map((s) => (s.hit ? `<mark class="rp-mark">${esc(s.text)}</mark>` : esc(s.text))).join("");
}
function rpPlain(segs) {
  return (segs || []).map((s) => s.text).join("");
}
function rpProductListHtml() {
  const r = rpS();
  if (!state.token) {
    return `<div class="rp-no-product"><p>登录后可使用 AI 精准替换与产品识别</p><a class="btn btn-primary btn-sm" href="${esc(loginHref("/replace"))}">${ico("user")} 登录 / 注册</a></div>`;
  }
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
    return `<div class="rp-cloud-tip">${ico("cloud")}<span>替换器现在需要登录使用：登录后产品保存在账号云端，换设备也能看到。<a href="${esc(loginHref("/replace"))}">立即登录</a></span></div>`;
  }
  if (r.cloud === "syncing") return `<div class="rp-cloud-tip">${ico("cloud")}<span>正在同步云端…</span></div>`;
  if (r.cloud === "err") {
    return `<div class="rp-cloud-tip is-err">${ico("alert")}<span>云端同步失败，已保存在本机 <button type="button" class="rp-linkbtn" onclick="rpCloudSync()">重试</button></span></div>`;
  }
  return `<div class="rp-cloud-tip is-ok">${ico("check")}<span>已同步到账号 ${esc(u.email)}</span></div>`;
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
        <h1>提示词替换器</h1>
        <p>把你的产品信息存一次，任何来源的提示词粘贴进来，AI 自动找出产品信息换成你的；新建产品时还能上传产品图，AI 自动填写产品信息。</p>
      </div>
      <button type="button" class="btn btn-ghost btn-sm rp-tut-btn" onclick="rpOpenTutorial()">${ico("book")} 使用教程</button>
    </div>
    <div class="rp-layout">
      <aside class="rp-side">
        <div class="rp-side-head">
          <h2>我的产品</h2>
          ${state.token ? `<button type="button" class="btn btn-ghost btn-sm" onclick="rpEditProduct()">${ico("plus")} 新建</button>` : `<a class="btn btn-primary btn-sm" href="${esc(loginHref("/replace"))}">${ico("user")} 登录</a>`}
        </div>
        <div class="rp-products" id="rp-products">${rpProductListHtml()}</div>
        <div class="rp-cloud" id="rp-cloud">${rpCloudHtml()}</div>
        <div class="rp-hist" id="rp-hist">
          <div class="rp-side-head"><h2>${ico("clock")} 历史记录</h2><button type="button" class="rp-linkbtn" onclick="rpOpenHistory()">查看全部</button></div>
          <div class="rp-hist-list" id="rp-hist-list">${rpHistListHtml()}</div>
        </div>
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
              <button type="button" id="rp-ai-btn" class="btn btn-primary btn-wide" onclick="rpAiRun()">${ico("sparkle")} AI 精准替换</button>
            </div>
          </div>
          <p class="rp-ai-hint" id="rp-ai-hint">${rpAiHintHtml()}</p>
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
function rpResultHtml() {
  const r = rpS();
  if (!r.result) {
    return `<div class="rp-card-head"><h2><span class="rp-step">2</span>替换结果</h2></div>
      <div class="rp-placeholder">${ico("sparkle")}<p>粘贴提示词后点击「AI 精准替换」，这里会显示替换好的提示词，改动的部分会高亮显示，也可以直接编辑。</p></div>`;
  }
  const fieldInputs = r.fields
    .map((f) => {
      const v = r.values[f] || "";
      return `<label class="rp-fitem ${v ? "is-ok" : "is-miss"}"><span>${esc(f)}</span><input data-rp-field="${esc(f)}" value="${esc(v)}" placeholder="待填" oninput="rpOverride(this.dataset.rpField, this.value)"></label>`;
    })
    .join("");
  const isAi = !!r.result.ai;
  const aiChanges = isAi ? r.aiChanges || [] : [];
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
      isAi && aiChanges.length
        ? `<div class="rp-fields rp-ai-changes"><p class="rp-fields-title">AI 已替换 ${aiChanges.length} 处（可核对后再复制）：</p><div class="rp-ai-chg-list">${aiChanges
            .map(
              (c) =>
                `<span class="rp-ai-chg"><b>${esc(c.field || "信息")}</b><span class="rp-ai-from">${esc(c.from || "")}</span>${ico("arrow")}<em>${esc(c.to || "")}</em></span>`,
            )
            .join("")}</div></div>`
        : ""
    }
    ${
      !isAi && noHit
        ? `<p class="rp-note">${ico("info")}<span>没在这条提示词里识别到产品信息——它既没有 <code>[产品名]</code> 这类占位符，也没写「产品名 []」「品牌：XX」「规格：XX」这类标注。可以改用上面的「AI 精准替换」自动识别，或在产品档案里设置「关键词替换」（如 <code>旧品牌=你的品牌</code>）。</span></p>`
        : ""
    }
    <div class="rp-missing" id="rp-missing">${rpMissingHtml()}</div>
    ${
      r.editing
        ? `<textarea id="rp-edit" class="rp-textarea rp-edit-area" aria-label="编辑替换结果" oninput="rpOnEditResult(this)">${esc(rpPlain(r.result.segs))}</textarea>
           <p class="rp-note rp-note-soft">${ico("info")}<span>正在直接编辑结果；点「完成编辑」回到高亮视图，或直接复制/继续修改。</span></p>`
        : `<div class="rp-output rp-editable" id="rp-output" contenteditable="true" spellcheck="false" data-placeholder="在此直接修改替换结果" oninput="rpOnOutputEdit(this)">${rpSegHtml(r.result.segs)}</div>
           <p class="rp-note rp-note-soft">${ico("info")}<span>${
             isAi
               ? "橙色为 AI 替换后的内容，结果可直接点击修改、复制；请核对品牌名、规格等关键信息是否符合你的产品。"
               : "橙色为已替换内容，结果可以直接点击修改；未填写的字段保留原占位符，不会悄悄删掉信息。生成前记得全部补齐。"
           }</span></p>`
    }
    ${r.result.unknownEmpty ? `<p class="rp-note rp-note-warn">${ico("alert")}<span>提示词里还有 ${r.result.unknownEmpty} 处空括号（<code>[]</code>、<code>【】</code> 这类）没有识别到对应的产品字段，已原样保留；可以直接在结果里点进去补上，或在产品档案里用「关键词替换」。</span></p>` : ""}
`;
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
function rpAiHintHtml() {
  const r = rpS();
  const q = r.aiQuota;
  const loginLine = `登录后每天免费 ${3} 次，超出后 ${5} 积分/次`;
  if (!state.token) {
    return `${ico("sparkle")}<span>AI 精准替换可自动识别并替换提示词里的品牌名、logo 文字与产品信息。<a href="${esc(loginHref("/replace"))}">登录</a>后使用：每天免费 <strong>3</strong> 次，之后 <strong>5 积分/次</strong>。</span>`;
  }
  if (!q) return `${ico("sparkle")}<span>AI 精准替换：每天免费 <strong>3</strong> 次，之后 <strong>5 积分/次</strong>；使用时提示词与产品信息会交由第三方模型处理（<a href="/privacy">隐私政策</a>）。</span>`;
  if (q.available === false) return `${ico("alert")}<span>AI 精准替换暂未开启，请稍后再试。</span>`;
  if (q.unlimited) return `${ico("sparkle")}<span>你已享有不限次数的 AI 精准替换。</span>`;
  const limit = Number(q.freeLimit) || 3;
  const price = Number(q.pricePoints) || 5;
  const left = Math.max(0, Number(q.freeLeft) || 0);
  if (left > 0) {
    return `${ico("sparkle")}<span>AI 精准替换：今日免费剩余 <strong>${left}</strong> / ${limit} 次 · 超出后 ${price} 积分/次；AI 处理说明见<a href="/privacy">隐私政策</a>。</span>`;
  }
  return `${ico("alert")}<span>今日 ${limit} 次免费 AI 替换已用完：继续使用 <strong>${price} 积分/次</strong>（<a href="/pricing">充值 / 兑换积分</a>）。</span>`;
}
function rpPaintAiHint() {
  const el = $("#rp-ai-hint");
  if (el) el.innerHTML = rpAiHintHtml();
}
async function rpLoadQuota() {
  if (!state.token) {
    rpS().aiQuota = null;
    rpS().aiFaceQuota = null;
    rpPaintAiHint();
    rpPaintFaceHint();
    return;
  }
  try {
    const q = await api("/api/replacer/ai/quota");
    if (!q || typeof q !== "object") return;
    const r = rpS();
    r.aiQuota = q;
    r.aiFaceQuota = (q.features && q.features.recognize) || null;
    rpPaintAiHint();
    rpPaintFaceHint();
  } catch {
    /* 额度接口失败不阻塞替换器 */
  }
}
// 把 AI 返回的替换结果按 changes 的「新值」高亮（命中词包 mark）
function rpAiSegs(text, changes) {
  const raw = String(text || "");
  const vals = [...new Set((changes || []).map((c) => String(c.to || "")).filter((v) => v.length >= 1))].sort((a, b) => b.length - a.length);
  if (!vals.length) return [{ text: raw, hit: false }];
  const re = new RegExp(vals.map((v) => v.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|"), "g");
  const segs = [];
  let last = 0;
  let m;
  while ((m = re.exec(raw))) {
    if (m[0].length === 0) {
      re.lastIndex++;
      continue;
    }
    if (m.index > last) segs.push({ text: raw.slice(last, m.index), hit: false });
    segs.push({ text: m[0], hit: true });
    last = m.index + m[0].length;
  }
  if (last < raw.length) segs.push({ text: raw.slice(last), hit: false });
  return segs.length ? segs : [{ text: raw, hit: false }];
}
async function rpAiRun() {
  const r = rpS();
  if (!state.token) {
    toast("请先登录后再使用 AI 精准替换", "warn");
    location.href = loginHref("/replace");
    return;
  }
  const ta = $("#rp-prompt");
  if (ta) r.prompt = ta.value;
  const text = String(r.prompt || "");
  if (!text.trim()) {
    toast("请先粘贴提示词", "warn");
    return;
  }
  const p = rpCurrentProduct();
  if (!p) {
    toast("先新建一个产品，填好产品信息", "warn");
    return;
  }
  if (r.aiLoading) return;
  r.aiLoading = true;
  const btn = $("#rp-ai-btn");
  if (btn) {
    btn.disabled = true;
    btn.innerHTML = `<span class="spinner spinner-btn"></span> AI 替换中…`;
  }
  try {
    const res = await api("/api/replacer/ai", {
      method: "POST",
      body: { prompt: text, product: { name: p.name, fields: p.fields || {} } },
      timeoutMs: 65000,
    });
    r.aiLoading = false;
    const outText = String(res.prompt || "");
    r.result = { segs: rpAiSegs(outText, res.changes || []), missing: [], used: [], unknownEmpty: 0, ai: true };
    r.aiChanges = Array.isArray(res.changes) ? res.changes : [];
    r.aiSource = res.source || "ai";
    r.aiModel = res.model || "";
    r.fields = [];
    r.values = {};
    r.tokens = null;
    r.editing = false;
    r.rules = [];
    r.overrides = {};
    if (res.quota) r.aiQuota = res.quota;
    rpPaintResult();
    rpPaintAiHint();
    rpLoadHistory(true);
    if (res.charged) {
      toast(`AI 精准替换完成，已扣 ${res.charged} 积分`, "ok");
      api("/api/me")
        .then((m) => {
          if (!m || !m.user) return;
          state.user = m.user;
          authbar();
          const q = rpS().aiQuota;
          if (q) {
            q.localPoints = Number(m.user.points) || 0;
            rpPaintAiHint();
          }
        })
        .catch(() => {});
    } else {
      toast("AI 精准替换完成", "ok");
    }
  } catch (e) {
    r.aiLoading = false;
    const code = e && e.data && e.data.code;
    if (e && e.status === 401) {
      toast("请先登录后再使用 AI 精准替换", "warn");
      location.href = loginHref("/replace");
    } else {
      toast((e && e.message) || "AI 替换失败，请稍后重试", code === "AI_NEED_POINTS" ? "warn" : "err");
      if (code === "AI_NEED_POINTS") rpLoadQuota();
    }
  } finally {
    const b = $("#rp-ai-btn");
    if (b) {
      b.disabled = false;
      b.innerHTML = `${ico("sparkle")} AI 精准替换`;
    }
  }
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
  r.autoRun = false;
  rpRender();
}
function rpPick(id) {
  const r = rpS();
  if (r.activeId === id || !r.products.some((p) => p.id === id)) return;
  r.activeId = id;
  r.overrides = {};
  rpStoreLocal();
  rpRender();
}
function rpCommit() {
  rpStoreLocal();
  rpRender();
  rpSyncCloud();
}
/* ---------------- 替换器使用教程（弹窗） ---------------- */
function rpTutModalHtml() {
  return `<div class="rp-modal rp-tut-modal" id="rp-modal" role="presentation" onclick="if(event.target===this)rpTutClose()">
    <div class="rp-modal-card rp-tut-card" role="dialog" aria-modal="true" aria-label="替换器使用教程">
      <div class="rp-modal-head">
        <h3>${ico("book")} 替换器使用教程</h3>
        <button type="button" class="rp-mini" aria-label="关闭" onclick="rpTutClose()">${ico("close")}</button>
      </div>
      <div class="rp-modal-body rp-tut-body">
        <p class="rp-tut-lead">第一次用？四步就能把任何来源的提示词换成你产品的版本。整个流程不需要自己改提示词，也不用懂 AI。</p>
        <ol class="rp-tut-steps">
          <li class="rp-tut-step">
            <span class="rp-tut-no">1</span>
            <div class="rp-tut-main">
              <strong>新建产品，上传产品图自动填</strong>
              <p>点击左侧「＋ 新建」，上传产品包装或产品的<em>正面、侧面、背面</em>照片（最多 3 张），点「AI 自动识别产品信息」，AI 会把产品名、品牌、规格、成分、配料、产地等自动填好，你再核对修改。识别免费、不扣积分。</p>
              <p class="rp-tut-tip">${ico("info")} 没有产品图也可以手动填写产品名、品牌、规格等字段，填得越全，替换越准。</p>
            </div>
          </li>
          <li class="rp-tut-step">
            <span class="rp-tut-no">2</span>
            <div class="rp-tut-main">
              <strong>粘贴你的提示词</strong>
              <p>把模板里复制出来的提示词，或者任何来源的提示词整段粘贴到右侧「粘贴提示词」框里。有没有 <code>[产品名]</code>、<code>[品牌]</code> 这类占位符都可以。</p>
            </div>
          </li>
          <li class="rp-tut-step">
            <span class="rp-tut-no">3</span>
            <div class="rp-tut-main">
              <strong>选择产品，点「AI 精准替换」</strong>
              <p>在左侧选中要用的产品（输入框下方会显示「当前使用产品：xxx」，可点「清空」重来），然后点橙色按钮「AI 精准替换」。AI 会找出提示词里的旧品牌、旧产品名、规格、卖点等信息，换成你产品档案里的内容。</p>
              <p class="rp-tut-tip">${ico("sparkle")} 每天免费 3 次，超出后 5 积分/次；AI 不会改写画面描述、风格、构图等其余文字。</p>
            </div>
          </li>
          <li class="rp-tut-step">
            <span class="rp-tut-no">4</span>
            <div class="rp-tut-main">
              <strong>核对结果，复制去 AI 出图</strong>
              <p>替换结果里<em>橙色高亮</em>的是被替换的部分。点「编辑结果」或直接在结果框里修改，确认品牌名、规格等无误后点「复制结果」，粘贴到你常用的 AI 出图工具里生成图片。</p>
            </div>
          </li>
        </ol>
        <div class="rp-tut-extra">
          <h4>${ico("clock")} 历史记录</h4>
          <p>每次 AI 替换成功后都会自动保存到左侧「历史记录」，按账号云端同步，换设备也能看到。点「查看全部」可以查看替换前后的完整提示词、复制结果，或「载入到替换器」继续修改。</p>
          <h4>${ico("info")} 常见问题</h4>
          <ul>
            <li><strong>提示词里没识别到我的产品？</strong> 检查左侧是否选中了正确的产品；也可以在产品的「关键词替换」里写 <code>旧词=你的词</code> 兜底。</li>
            <li><strong>AI 漏改或改错了？</strong> 可以直接在结果框里手动改，改动会随「复制结果」一起带走。</li>
            <li><strong>换电脑还能用吗？</strong> 登录同一账号即可，产品档案和历史记录都会自动同步。</li>
          </ul>
        </div>
      </div>
      <div class="rp-modal-foot">
        <span class="rp-modal-gap"></span>
        <button type="button" class="btn btn-primary" onclick="rpTutClose()">知道了，开始使用</button>
      </div>
    </div>
  </div>`;
}
function rpOpenTutorial() {
  rpCloseTutNode();
  const wrap = document.createElement("div");
  wrap.innerHTML = rpTutModalHtml();
  const node = wrap.firstElementChild;
  if (node) document.body.appendChild(node);
}
function rpCloseTutNode() {
  const el = $("#rp-modal");
  if (el && el.classList.contains("rp-tut-modal")) el.remove();
}
function rpTutClose() {
  rpCloseTutNode();
}

/* ---------------- 替换器历史记录：查看、复用、复制、删除 ---------------- */
function rpHistS() {
  const r = rpS();
  if (!r.hist) r.hist = { list: [], loaded: false, loading: false, err: "", openId: "", item: null, itemLoading: false, open: false };
  return r.hist;
}
function rpHistTime(ts) {
  const d = new Date(Number(ts) || 0);
  if (isNaN(d.getTime())) return "";
  const p = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
}
function rpHistCountHtml() {
  const h = rpHistS();
  return h.loaded && h.list.length ? `<span class="rp-hist-count">${h.list.length >= 50 ? "50+" : h.list.length}</span>` : "";
}
function rpPaintHistCount() {
  const el = $("#rp-hist-count");
  if (el) el.innerHTML = rpHistCountHtml();
}
async function rpLoadHistory(force) {
  const h = rpHistS();
  if (!state.token || !state.user) {
    h.list = [];
    h.loaded = false;
    rpPaintHistCount();
    if (h.open) rpPaintHistModal();
    return;
  }
  if (h.loading) return;
  if (h.loaded && !force) return;
  h.loading = true;
  h.err = "";
  try {
    const res = await api("/api/replacer/history");
    h.list = Array.isArray(res && res.items) ? res.items : [];
    h.loaded = true;
  } catch (e) {
    h.err = (e && e.message) || "加载失败";
  }
  h.loading = false;
  rpPaintHistCount();
  if (h.open) rpPaintHistModal();
  else if (currentRoute().head === "replace" && $("#rp-hist-list")) rpPaintHistList();
}
function rpHistListHtml() {
  const h = rpHistS();
  if (!state.token) {
    return `<div class="rp-hist-empty"><p>登录后可查看你的替换历史，按账号云端保存，换设备也能看到。</p><a class="btn btn-primary btn-sm" href="${esc(loginHref("/replace"))}">${ico("user")} 登录 / 注册</a></div>`;
  }
  if (h.loading && !h.loaded) return `<div class="rp-hist-empty"><span class="spinner"></span><p>正在加载历史记录…</p></div>`;
  if (h.err && !h.list.length) {
    return `<div class="rp-hist-empty"><p>历史记录加载失败：${esc(h.err)}</p><button type="button" class="btn btn-ghost btn-sm" onclick="rpLoadHistory(true)">重试</button></div>`;
  }
  if (!h.list.length) {
    return `<div class="rp-hist-empty"><p>还没有历史记录。用「AI 精准替换」成功后，这里会自动保存你输入和替换后的提示词。</p></div>`;
  }
  return `<ul class="rp-hist-list">${h.list
    .map((it) => {
      const vs = it.changes && it.changes.length ? `${it.changes.length} 处替换` : "已替换";
      return `<li class="rp-hist-item">
        <button type="button" class="rp-hist-open" onclick="rpHistOpen('${esc(it.id)}')">
          <span class="rp-hist-title">${esc(it.productName || "未命名产品")}</span>
          <span class="rp-hist-meta">${esc(rpHistTime(it.createdAt))} · ${vs}</span>
          <span class="rp-hist-snip">${esc(it.inputPrompt || "")}</span>
        </button>
        <button type="button" class="rp-mini" aria-label="删除这条历史记录" onclick="rpHistDelete('${esc(it.id)}', event)">${ico("trash")}</button>
      </li>`;
    })
    .join("")}</ul>
    <p class="rp-hist-foot">仅保留最近 100 条，仅你自己可见。</p>`;
}
function rpPaintHistList() {
  const box = $("#rp-hist-list");
  if (box) box.innerHTML = rpHistListHtml();
}
function rpHistModalHtml() {
  const h = rpHistS();
  const it = h.item;
  let body;
  if (!h.openId) body = rpHistListHtml();
  else if (h.itemLoading) body = `<div class="rp-hist-empty"><span class="spinner"></span><p>正在加载…</p></div>`;
  else if (!it) body = `<div class="rp-hist-empty"><p>这条历史记录不存在或已删除。</p><button type="button" class="btn btn-ghost btn-sm" onclick="rpHistBack()">返回列表</button></div>`;
  else {
    const chg = (it.changes || []).length
      ? `<div class="rp-fields rp-ai-changes"><p class="rp-fields-title">当时 AI 替换了 ${it.changes.length} 处：</p><div class="rp-ai-chg-list">${it.changes
          .map((c) => `<span class="rp-ai-chg"><b>${esc(c.field || "信息")}</b><span class="rp-ai-from">${esc(c.from || "")}</span>${ico("arrow")}<em>${esc(c.to || "")}</em></span>`)
          .join("")}</div></div>`
      : "";
    body = `<div class="rp-hist-detail-meta">${esc(rpHistTime(it.createdAt))} · 产品：${esc(it.productName || "未命名")}</div>
      ${chg}
      <div class="rp-hist-block"><div class="rp-hist-block-head"><strong>替换前的提示词</strong><button type="button" class="rp-linkbtn" onclick="rpHistCopy('in')">${ico("copy")} 复制</button></div><pre class="rp-hist-pre" id="rp-hist-in">${esc(it.inputPrompt || "")}</pre></div>
      <div class="rp-hist-block"><div class="rp-hist-block-head"><strong>替换后的提示词</strong><button type="button" class="rp-linkbtn" onclick="rpHistCopy('out')">${ico("copy")} 复制</button></div><pre class="rp-hist-pre rp-hist-pre-out" id="rp-hist-out">${esc(it.outputPrompt || "")}</pre></div>`;
  }
  return `<div class="rp-modal rp-hist-modal" id="rp-modal" role="presentation" onclick="if(event.target===this)rpHistClose()">
    <div class="rp-modal-card rp-hist-card" role="dialog" aria-modal="true" aria-label="替换历史记录">
      <div class="rp-modal-head">
        <h3>${h.openId ? `<button type="button" class="rp-hist-back" onclick="rpHistBack()" aria-label="返回历史列表">${ico("chev")}</button>` : ""}${ico("clock")} 替换历史记录</h3>
        <button type="button" class="rp-mini" aria-label="关闭" onclick="rpHistClose()">${ico("close")}</button>
      </div>
      <div class="rp-modal-body">${body}</div>
      ${
        h.openId && it
          ? `<div class="rp-modal-foot"><button type="button" class="btn btn-primary btn-sm" onclick="rpHistReuse()">${ico("edit")} 载入到替换器</button><span class="rp-modal-gap"></span><button type="button" class="btn btn-ghost btn-sm" onclick="rpHistCopy('out')">${ico("copy")} 复制替换后</button></div>`
          : ""
      }
    </div>
  </div>`;
}
function rpPaintHistModal() {
  const old = $("#rp-modal");
  if (old && old.classList.contains("rp-hist-modal")) old.remove();
  const wrap = document.createElement("div");
  wrap.innerHTML = rpHistModalHtml();
  const node = wrap.firstElementChild;
  if (node) document.body.appendChild(node);
}
function rpOpenHistory() {
  rpCloseTutNode();
  if (!state.token) {
    toast("登录后可查看历史记录", "warn");
    location.href = loginHref("/replace");
    return;
  }
  const h = rpHistS();
  h.open = true;
  h.openId = "";
  h.item = null;
  rpPaintHistModal();
  rpLoadHistory(true);
}
function rpHistClose() {
  const h = rpHistS();
  h.open = false;
  h.openId = "";
  h.item = null;
  rpPaintHistCount();
  const el = $("#rp-modal");
  if (el && el.classList.contains("rp-hist-modal")) el.remove();
}
function rpHistBack() {
  const h = rpHistS();
  h.openId = "";
  h.item = null;
  rpPaintHistModal();
}
async function rpHistOpen(id) {
  const h = rpHistS();
  h.openId = id;
  h.item = null;
  h.itemLoading = true;
  rpPaintHistModal();
  try {
    const res = await api("/api/replacer/history?id=" + encodeURIComponent(id));
    if (rpHistS().openId !== id) return;
    h.item = (res && res.item) || null;
  } catch (e) {
    if (rpHistS().openId !== id) return;
    h.item = null;
    toast((e && e.message) || "加载失败", "err");
  }
  h.itemLoading = false;
  if (h.openId === id) rpPaintHistModal();
}
function rpHistCopy(which) {
  const h = rpHistS();
  const it = h.item;
  if (!it) return;
  const text = which === "in" ? it.inputPrompt : it.outputPrompt;
  copyToClipboard(text || "", () => toast(which === "in" ? "已复制替换前的提示词" : "已复制替换后的提示词", "ok"));
}
function rpHistReuse() {
  const h = rpHistS();
  const it = h.item;
  if (!it) return;
  const r = rpS();
  const p = r.products.find((x) => x.name === it.productName);
  if (p) r.activeId = p.id;
  r.prompt = String(it.outputPrompt || it.inputPrompt || "");
  r.source = `来自历史记录 · ${rpHistTime(it.createdAt)}`;
  r.result = { segs: [{ text: r.prompt, hit: false }], missing: [], used: [], unknownEmpty: 0, ai: true };
  r.aiChanges = Array.isArray(it.changes) ? it.changes : [];
  r.aiSource = "history";
  r.fields = [];
  r.values = {};
  r.tokens = null;
  r.editing = false;
  r.overrides = {};
  r.rules = [];
  rpStoreLocal();
  rpHistClose();
  rpRender();
  toast("已载入到替换器，可以继续编辑或复制", "ok");
}
async function rpHistDelete(id, ev) {
  if (ev && ev.stopPropagation) ev.stopPropagation();
  if (!confirm("删除这条历史记录？删除后不可恢复。")) return;
  const h = rpHistS();
  try {
    await api("/api/replacer/history/" + encodeURIComponent(id), { method: "DELETE" });
    h.list = h.list.filter((x) => x.id !== id);
    if (h.openId === id) {
      h.openId = "";
      h.item = null;
    }
    rpPaintHistCount();
    rpPaintHistModal();
    rpPaintHistList();
    toast("已删除", "ok");
  } catch (e) {
    toast((e && e.message) || "删除失败，请稍后重试", "err");
  }
}
/* ---------------- 产品信息 AI 识别：上传正面 / 侧面 / 背面图，自动填写产品档案 ---------------- */
const RP_VISION_SIDES = ["正面", "侧面", "背面"];
const RP_VISION_MAX_EDGE = 1280; // 上传前把图片长边压到 1280px 以内，减小请求体
const RP_VISION_QUALITY = 0.82;
let rpVisionImages = []; // [{ side, src, name }]，最多 3 张，仅当前弹窗内有效

function rpVisionQuota() {
  return rpS().aiFaceQuota || null;
}
// 产品信息 AI 识别额度描述：免费使用，不计次、不扣积分
function rpFaceQuotaText() {
  if (!state.token) return "登录后免费使用，不扣积分";
  return "AI 自动识别免费使用，不扣积分";
}
function rpPaintFaceHint() {
  const el = $("#rp-face-hint");
  if (el) el.innerHTML = `${ico("sparkle")}<span>${esc(rpFaceQuotaText())}；图片仅用于本次识别，不保存。</span>`;
  const btn = $("#rp-face-btn");
  if (btn) btn.disabled = !!rpS().aiRecLoading;
  const lb = $("#rp-face-btn-label");
  if (lb) lb.textContent = !state.token ? "登录后 AI 自动识别" : rpS().aiRecLoading ? "正在识别产品信息…" : "AI 自动识别产品信息";
}
function rpPaintVisionSlots() {
  const box = $("#rp-vision-slots");
  if (!box) return;
  box.innerHTML = RP_VISION_SIDES.map((side, i) => {
    const im = rpVisionImages.find((x) => x.side === side);
    return `<div class="rp-vslot${im ? " has-img" : ""}" data-side="${esc(side)}">
      <div class="rp-vslot-box" role="button" tabindex="0" onclick="rpVisionPick('${esc(side)}')" onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();rpVisionPick('${esc(side)}')}">${
        im ? `<img src="${esc(im.src)}" alt="${esc(side)}图预览">
          <button type="button" class="rp-vslot-del" aria-label="移除${esc(side)}图" onclick="event.stopPropagation();rpVisionRemove('${esc(side)}')">${ico("close")}</button>`
          : `<span class="rp-vslot-plus">${ico("plus")}</span><span class="rp-vslot-add">上传${esc(side)}图</span>`
      }</div>
      <span class="rp-vslot-cap">${esc(side)}</span>
      <input type="file" accept="image/jpeg,image/png,image/webp" hidden data-rp-vfile="${esc(side)}" onchange="rpVisionFile(this, '${esc(side)}')">
    </div>`;
  }).join("");
}
function rpVisionPick(side) {
  if (!state.token) {
    toast("请先登录后再使用 AI 识别产品信息", "warn");
    location.href = loginHref("/replace");
    return;
  }
  const el = document.querySelector(`#rp-vision-slots [data-rp-vfile="${side}"]`);
  if (el) el.click();
}
function rpVisionRemove(side) {
  rpVisionImages = rpVisionImages.filter((x) => x.side !== side);
  rpPaintVisionSlots();
}
// 把选中的图片等比压缩到长边 ≤ 1280（JPEG），再转 data URL；失败时退回原图
async function rpVisionCompress(file) {
  const readAsDataUrl = (blob) =>
    new Promise((resolve, reject) => {
      const fr = new FileReader();
      fr.onload = () => resolve(String(fr.result || ""));
      fr.onerror = () => reject(new Error("读取图片失败"));
      fr.readAsDataURL(blob);
    });
  const img = await new Promise((resolve, reject) => {
    const u = URL.createObjectURL(file);
    const im = new Image();
    im.onload = () => {
      URL.revokeObjectURL(u);
      resolve(im);
    };
    im.onerror = () => {
      URL.revokeObjectURL(u);
      reject(new Error("图片无法解析"));
    };
    im.src = u;
  });
  const scale = Math.min(1, RP_VISION_MAX_EDGE / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
  const w = Math.max(1, Math.round((img.naturalWidth || 1) * scale));
  const h = Math.max(1, Math.round((img.naturalHeight || 1) * scale));
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, w, h);
  ctx.drawImage(img, 0, 0, w, h);
  const blob = await new Promise((resolve) => canvas.toBlob((b) => resolve(b), "image/jpeg", RP_VISION_QUALITY));
  return blob ? await readAsDataUrl(blob) : await readAsDataUrl(file);
}
async function rpVisionFile(input, side) {
  const file = input && input.files && input.files[0];
  input.value = "";
  if (!file) return;
  if (!/^image\/(jpeg|png|webp)$/i.test(file.type || "")) {
    toast("仅支持 JPG / PNG / WebP 图片", "warn");
    return;
  }
  if (file.size > 15 * 1024 * 1024) {
    toast("图片不能超过 15MB，请压缩后再上传", "warn");
    return;
  }
  try {
    const src = await rpVisionCompress(file);
    rpVisionImages = rpVisionImages.filter((x) => x.side !== side);
    rpVisionImages.push({ side, src, name: file.name || side + ".jpg" });
    rpPaintVisionSlots();
  } catch (e) {
    toast("图片处理失败，请换一张试试", "err");
  }
}
async function rpVisionRecognize() {
  if (rpS().aiRecLoading) return;
  if (!state.token) {
    toast("请先登录后再使用 AI 识别产品信息", "warn");
    location.href = loginHref("/replace");
    return;
  }
  if (!rpVisionImages.length) {
    toast("请先上传至少一张产品图片（正面 / 侧面 / 背面）", "warn");
    return;
  }
  const r = rpS();
  r.aiRecLoading = true;
  rpPaintFaceHint();
  const btn = $("#rp-face-btn");
  const lb = $("#rp-face-btn-label");
  const oldLb = lb ? lb.textContent : "";
  try {
    const res = await api("/api/replacer/product-ai", {
      method: "POST",
      body: { images: rpVisionImages.map((x) => ({ side: x.side, src: x.src })) },
      timeoutMs: 70000,
    });
    r.aiRecLoading = false;
    if (res && res.quota) r.aiFaceQuota = res.quota;
    // 用识别结果填写表单（只填空位或覆盖已有值？用户要求自动填充后自己可改：直接覆盖为识别值，用户可继续修改）
    const nameEl = $("#rpf-name");
    if (res.name && nameEl) nameEl.value = res.name;
    let filled = 0;
    Object.keys(res.fields || {}).forEach((k) => {
      const el = document.querySelector(`#rp-modal [data-rpf="${k}"]`);
      if (el && res.fields[k]) {
        el.value = res.fields[k];
        filled++;
      }
    });
    // 识别到但表单里没有对应字段的信息（如保质期、储存方式、生产商、许可证号、条形码）补到表单末尾，可自行修改或清空
    const extra = Object.keys(res.fields || {}).filter((k) => k && k !== "关键词替换" && !document.querySelector(`#rp-modal [data-rpf="${k}"]`));
    const extraEl = $("#rp-vision-extra");
    const extraInputs = $("#rp-vision-extra-fields");
    if (extraEl && extraInputs) {
      extraInputs.innerHTML = "";
      extra.forEach((k) => {
        const v = String(res.fields[k] || "").trim().slice(0, 500);
        if (!v) return;
        const lab = document.createElement("label");
        lab.className = "field";
        const sp = document.createElement("span");
        sp.textContent = k;
        const inp = document.createElement("input");
        inp.setAttribute("data-rpf", k);
        inp.setAttribute("maxlength", "500");
        inp.value = v;
        lab.appendChild(sp);
        lab.appendChild(inp);
        extraInputs.appendChild(lab);
      });
      extraEl.hidden = !extraInputs.children.length;
    }
    rpPaintFaceHint();
    if (res.charged) {
      toast(`AI 识别完成，已扣 ${res.charged} 积分，请核对后保存`, "ok");
      api("/api/me")
        .then((m) => {
          if (!m || !m.user) return;
          state.user = m.user;
          authbar();
        })
        .catch(() => {});
    } else {
      toast(filled || res.name ? `AI 已识别并填写 ${filled + (res.name ? 1 : 0)} 项信息，请核对后保存` : "AI 未识别到产品信息，请手动填写", "ok");
    }
  } catch (e) {
    r.aiRecLoading = false;
    const code = e && e.data && e.data.code;
    if (e && e.status === 401) {
      toast("请先登录后再使用 AI 识别产品信息", "warn");
      location.href = loginHref("/replace");
    } else {
      toast((e && e.message) || "AI 识别失败，请稍后重试", code === "AI_NEED_POINTS" ? "warn" : "err");
      if (code === "AI_NEED_POINTS") rpLoadQuota();
    }
  } finally {
    rpS().aiRecLoading = false;
    rpPaintFaceHint();
    if (btn) btn.disabled = false;
    if (lb) lb.textContent = !state.token ? "登录后 AI 自动识别" : "AI 自动识别产品信息";
  }
}

function rpEditProduct(id) {
  rpCloseTutNode();
  const r = rpS();
  if (!state.token) {
    toast("请先登录后再保存产品档案", "warn");
    location.href = loginHref("/replace");
    return;
  }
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
          <div class="rp-vision">
            <div class="rp-vision-head">
              <div>
                <strong>${ico("sparkle")} 上传产品图，AI 自动填写</strong>
                <p>拍或上传产品包装 / 产品的正面、侧面、背面照，AI 会识别产品名、品牌、规格、成分、配料、产地等信息并自动填好，你可以再手动修改。</p>
              </div>
            </div>
            <div class="rp-vision-slots" id="rp-vision-slots"></div>
            <div class="rp-vision-foot">
              <p class="rp-ai-hint" id="rp-face-hint">${rpFaceHintInner()}</p>
              <button type="button" class="btn btn-primary" id="rp-face-btn" onclick="rpVisionRecognize()">${ico("sparkle")} <span id="rp-face-btn-label">AI 自动识别产品信息</span></button>
            </div>
            <div class="rp-vision-extra" id="rp-vision-extra" hidden>
              <p>额外识别到的信息（未对应到上方字段，可修改或删除）：</p>
              <div class="form-grid rp-form" id="rp-vision-extra-fields"></div>
            </div>
          </div>
          <div class="form-grid rp-form">
            <label class="field span-2"><span>产品名 <em>*</em></span><input id="rpf-name" maxlength="60" value="${esc(editing ? editing.name : "")}" placeholder="如：长白山人参礼盒"></label>
            ${formHtml}
            <label class="field span-2"><span>关键词替换 <small class="field-hint">可选 · 每行一条：原词=替换词</small></span><textarea data-rpf="关键词替换" rows="3" placeholder="人参=西洋参&#10;长白山=云南">${esc(f["关键词替换"] || "")}</textarea></label>
          </div>
          <p class="rp-form-hint">填得越全，替换越准：提示词里的 <code>[产品名]</code>、<code>[品牌]</code>、<code>[规格]</code>、<code>【卖点】</code>、<code>【文案】</code>、<code>【包装】</code> 等都会自动匹配；未填的字段保留原占位符。关键词替换用于提示词里写死的旧词兜底。</p>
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
  rpVisionImages = [];
  rpPaintVisionSlots();
  rpPaintFaceHint();
  const inp = $("#rpf-name");
  if (inp) inp.focus();
}
// 弹窗内 AI 提示（不依赖 #rp-face-hint 存在）
function rpFaceHintInner() {
  return `${ico("sparkle")}<span>${esc(rpFaceQuotaText())}；图片仅用于本次识别，不保存。</span>`;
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
  if (!state.token) {
    toast("请先登录后再保存产品档案", "warn");
    rpCloseModal();
    location.href = loginHref("/replace");
    return;
  }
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
  if (currentRoute().head === "replace") {
    rpPaintCloud();
    rpPaintProducts();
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
    r.result = null;
    rpRender();
    rpPaintAiHint();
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
  r.source = "";
  const tplId = q && q.get("tpl");
  rpRender();
  if (tplId) rpLoadTemplatePrompt(tplId, Number((q && q.get("i")) || 0));
  if (state.user && state.token) rpCloudSync();
  if (state.user && state.token) rpLoadHistory();
  rpLoadQuota();
}

/* ---------------- 共创计划（Advocate Program）：邀请返佣 ---------------- */
// 统一 50% 档位（共创伙伴）：所有推广者同一比例
function advBadgeHtml(a, big = false) {
  if (!a) return "";
  return `<span class="adv-badge${big ? " adv-badge-lg" : ""}">${ico("sparkle")} ${esc(a.levelName || "共创伙伴")}</span>`;
}
function advMoney(cents) {
  const n = Number(cents || 0) / 100;
  return (n < 0 ? "-¥" : "¥") + Math.abs(n).toFixed(2);
}
function advInviteUrl(code) {
  return `${location.origin}/${encodeURIComponent(code || "")}`;
}
function advCopyLink() {
  const p = state.adv && state.adv.profile;
  if (!p) return;
  copyToClipboard(advInviteUrl(p.code), () => toast("邀请链接已复制", "ok"));
}
function advCopyCode() {
  const p = state.adv && state.adv.profile;
  if (!p) return;
  copyToClipboard(p.code, () => toast("邀请码已复制", "ok"));
}
const ADV_DEFAULT_CHANNELS = ["小红书", "抖音", "视频号", "微信公众号", "B 站", "微博", "知乎", "微信群 / 朋友圈", "电商商家 / 社群", "其他"];
const ADV_DEFAULT_AUDIENCES = ["1 万以下", "1–5 万", "5–10 万", "10–50 万", "50 万以上", "不确定"];
function advOptionsHtml(data) {
  const o = (data && data.options) || {};
  return { channels: o.channels && o.channels.length ? o.channels : ADV_DEFAULT_CHANNELS, audiences: o.audiences && o.audiences.length ? o.audiences : ADV_DEFAULT_AUDIENCES };
}
// 将旧数据的单个 channel 字符串拆成数组回填
function advChannelsOf(p) {
  if (p && Array.isArray(p.channels) && p.channels.length) return p.channels;
  const raw = String((p && p.channel) || "").trim();
  if (!raw) return [];
  return raw.split(/[、,，\/|]/).map((x) => x.trim()).filter(Boolean);
}
function advProfileFormHtml(p, opts) {
  p = p || {};
  const opt = opts || { channels: ADV_DEFAULT_CHANNELS, audiences: ADV_DEFAULT_AUDIENCES };
  const chosen = advChannelsOf(p);
  const qr = p.alipayQr || "";
  const chanChips = opt.channels
    .map(
      (c) =>
        `<label class="adv-chip"><input type="checkbox" name="adv-channel-cb" value="${esc(c)}" ${chosen.includes(c) ? "checked" : ""} onchange="advSyncChannelOther()"><span>${esc(c)}</span></label>`,
    )
    .join("");
  const audOpts = opt.audiences
    .map((x) => `<option value="${esc(x)}" ${p.audienceSize === x ? "selected" : ""}>${esc(x)}</option>`)
    .join("");
  const otherOn = chosen.includes("其他");
  return `<div class="cr-form adv-form">
    <div class="span-2 cr-form-sep">基本信息 <small>用于资格审核与结算联系</small></div>
    <label class="field"><span>姓名 <em>*</em></span><input id="adv-name" maxlength="30" autocomplete="name" placeholder="怎么称呼你" value="${esc(p.realName || "")}"></label>
    <label class="field"><span>联系邮箱 <em>*</em></span><input id="adv-email" type="email" maxlength="100" autocomplete="email" placeholder="name@example.com" value="${esc(p.contactEmail || "")}"></label>
    <label class="field"><span>手机号 <small class="field-hint">或微信号至少填一项</small></span><input id="adv-phone" type="tel" maxlength="20" autocomplete="tel" placeholder="用于结算与审核联系" value="${esc(p.contactPhone || "")}"></label>
    <label class="field"><span>微信号</span><input id="adv-wechat" maxlength="40" placeholder="微信号" value="${esc(p.contactWechat || "")}"></label>

    <div class="span-2 cr-form-sep">推广情况 <small>让我们了解你会在哪里、以什么方式推广 LunaSol</small></div>
    <div class="field span-2"><span>推广渠道 <em>*</em> <small class="field-hint">可多选</small></span>
      <div class="adv-chips" id="adv-channels" role="group" aria-label="推广渠道">${chanChips}</div>
    </div>
    <label class="field span-2 adv-channel-other" id="adv-channel-other-wrap" ${otherOn ? "" : "hidden"}><span>其他渠道说明 <em>*</em></span><input id="adv-channel-other" maxlength="200" placeholder="请简单说明你的其他推广渠道" value="${esc(p.channelOther || "")}"></label>
    <label class="field"><span>粉丝 / 私域量级 <em>*</em></span><select id="adv-audience" required><option value="">请选择</option>${audOpts}</select></label>
    <label class="field"><span>主要平台账号或主页链接 <em>*</em></span><input id="adv-platform" maxlength="200" placeholder="如 @小红书昵称 / 主页链接" value="${esc(p.platformAccount || "")}"></label>
    <label class="field span-2"><span>推广方式 <em>*</em></span><input id="adv-style" maxlength="200" placeholder="如 图文种草 / 短视频测评 / 社群分享 / 教程拆解" value="${esc(p.promoStyle || "")}"></label>
    <label class="field span-2"><span>补充说明 <small class="field-hint">选填</small></span><textarea id="adv-bio" maxlength="300" rows="2" placeholder="你的受众是谁、擅长什么内容、过往是否有带货 / 推广经验等">${esc(p.bio || "")}</textarea></label>

    <div class="span-2 cr-form-sep">收款信息 <small>每月月底结算上月佣金，通过支付宝打款到以下账号</small></div>
    <label class="field"><span>支付宝账号 <em>*</em></span><input id="adv-alipay-account" maxlength="60" placeholder="手机号 / 邮箱 / 支付宝账号" value="${esc(p.alipayAccount || "")}"></label>
    <label class="field"><span>支付宝收款人姓名 <em>*</em></span><input id="adv-alipay-name" maxlength="30" placeholder="需与支付宝实名一致" value="${esc(p.alipayName || "")}"></label>
    <div class="span-2 adv-qr-field">
      <div class="adv-qr-box" id="adv-qr-box" role="button" tabindex="0" onclick="advPickQr()" onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();advPickQr();}">${
        qr ? `<img src="${esc(mediaUrl(qr))}" alt="收款二维码预览">` : `<span>${ico("image")} 点击上传支付宝收款二维码</span>`
      }</div>
      <input type="file" id="adv-qr-file" accept="image/jpeg,image/png,image/webp,image/gif,image/avif" hidden onchange="advUploadQr(this)">
      <input type="hidden" id="adv-alipay-qr" value="${esc(qr)}">
      <div class="adv-qr-side">
        <strong>支付宝收款二维码 <small>可选，建议上传</small></strong>
        <p class="rp-head-hint">方便按二维码核对打款；支持 JPG / PNG / WebP / GIF / AVIF，单张 ≤ 5MB，不会公开展示。</p>
        <div class="cr-img-ops">
          <button type="button" class="btn btn-ghost btn-sm" onclick="advPickQr()">${ico("upload")} 选择图片</button>
          <button type="button" class="btn btn-ghost btn-sm" onclick="advClearQr()">移除</button>
        </div>
      </div>
    </div>
  </div>`;
}
function advSyncChannelOther() {
  const wrap = document.getElementById("adv-channel-other-wrap");
  if (!wrap) return;
  const chosen = advReadChannels();
  wrap.hidden = !chosen.includes("其他");
}
function advReadChannels() {
  return Array.from(document.querySelectorAll('#adv-channels input[name="adv-channel-cb"]:checked')).map((el) => el.value);
}
function advReadForm() {
  const val = (id) => {
    const el = document.getElementById(id);
    return el ? String(el.value || "").trim() : "";
  };
  return {
    realName: val("adv-name"),
    contactEmail: val("adv-email"),
    contactPhone: val("adv-phone"),
    contactWechat: val("adv-wechat"),
    channels: advReadChannels(),
    audienceSize: val("adv-audience"),
    platformAccount: val("adv-platform"),
    promoStyle: val("adv-style"),
    channelOther: val("adv-channel-other"),
    bio: val("adv-bio"),
    alipayAccount: val("adv-alipay-account"),
    alipayName: val("adv-alipay-name"),
    alipayQr: val("adv-alipay-qr"),
  };
}
function advValidateForm(f) {
  if (!f.realName) return "请填写姓名";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.contactEmail)) return "请填写正确的联系邮箱";
  if (!f.contactPhone && !f.contactWechat) return "手机号和微信号至少填写一项，便于结算联系";
  if (f.contactPhone && !/^[0-9+\-\s()]{5,20}$/.test(f.contactPhone)) return "手机号格式不正确";
  if (!f.channels || !f.channels.length) return "请至少选择一个推广渠道";
  if (f.channels.includes("其他") && !f.channelOther) return "选择「其他」渠道时请补充说明";
  if (!f.audienceSize) return "请选择粉丝 / 私域量级";
  if (!f.platformAccount) return "请填写主要平台账号或主页链接";
  if (!f.promoStyle) return "请填写推广方式";
  if (f.alipayAccount.length < 2) return "请填写支付宝账号";
  if (!f.alipayName) return "请填写支付宝收款人姓名";
  return "";
}
function advPickQr() {
  const f = document.getElementById("adv-qr-file");
  if (f) f.click();
}
function advSetQrPreview(url) {
  const box = document.getElementById("adv-qr-box");
  if (box) {
    box.innerHTML = url ? `<img src="${esc(mediaUrl(url))}" alt="收款二维码预览">` : `<span>${ico("image")} 点击上传支付宝收款二维码</span>`;
  }
  const inp = document.getElementById("adv-alipay-qr");
  if (inp) inp.value = url || "";
}
function advClearQr() {
  advSetQrPreview("");
}
async function advUploadQr(input) {
  const file = input && input.files && input.files[0];
  if (input) input.value = "";
  if (!file) return;
  if (!COVER_TYPES.includes(file.type)) return toast("仅支持 JPG / PNG / WebP / GIF / AVIF 图片", "err");
  if (file.size > COVER_MAX_BYTES) return toast("图片不能超过 5MB", "err");
  const fd = new FormData();
  fd.append("file", file);
  const box = document.getElementById("adv-qr-box");
  if (box) box.classList.add("uploading");
  try {
    const res = await api("/api/advocate/upload", { method: "POST", body: fd });
    advSetQrPreview(res.url);
    toast("收款二维码已上传，记得保存资料", "ok");
  } catch (e) {
    if (e.status === 401) return goLogin("/advocate");
    toast(e.message, "err");
  } finally {
    if (box) box.classList.remove("uploading");
  }
}
function advLevelsHtml(levels) {
  // 统一 50% 档位：只渲染一张权益卡
  const lv = (levels && levels[0]) || { rate: 50, name: "共创伙伴", benefits: [] };
  return `<div class="adv-levels adv-levels-single">
    <div class="adv-level-card is-entry">
      <div class="adv-level-top"><span class="adv-badge">${ico("sparkle")} ${esc(lv.name || "共创伙伴")}</span><strong>${esc(lv.rate)}%<small>返佣</small></strong></div>
      <div class="adv-level-req">开通即享，不设门槛</div>
      <ul class="adv-level-benefits">${(lv.benefits || []).map((b) => `<li>${ico("check")} ${esc(b)}</li>`).join("")}</ul>
    </div>
    <div class="adv-level-note">
      <p><strong>怎么算佣金：</strong>被邀请用户每笔付费订单（积分充值、永久订阅）实付金额的 50%，按分向下取整。佣金来自平台收入的一部分，不影响好友购买的价格和权益。</p>
      <p><strong>怎么结算：</strong>每月月底结算上一个月佣金，支付宝打款；订单退款对应佣金作废，已结算的在后续佣金中扣回。</p>
      <p><strong>怎么加入：</strong>填写下方推广情况与收款信息并提交，即开通专属邀请码与数据看板。</p>
    </div>
  </div>`;
}
async function advocatePage() {
  const seq = ++state.routeSeq;
  setTitle("共创计划");
  stopOrderPoll();
  if (!state.user) return goLogin("/advocate");
  $("#app").innerHTML = loadingBlock("加载共创计划…");
  try {
    const data = await api("/api/advocate");
    if (seq !== state.routeSeq) return;
    state.adv = data;
    renderAdvocatePage(data);
  } catch (e) {
    if (seq !== state.routeSeq) return;
    if (e.status === 401 || !state.user) return goLogin("/advocate");
    $("#app").innerHTML = errorCard("加载失败", e.message, '<button class="btn btn-ghost" onclick="advocatePage()">重试</button>');
  }
}
function renderAdvocatePage(data) {
  if (!data || !data.joined) return renderAdvJoin(data || { levels: [] });
  return renderAdvDash(data);
}
function renderAdvJoin(data) {
  setTitle("共创计划");
  const u = state.user || {};
  const opt = advOptionsHtml(data);
  $("#app").innerHTML = `<section class="adv-page">
    <div class="page-head adv-hero">
      <div>
        <h1>共创计划</h1>
        <p class="adv-lead">分享 LunaSol，把好用的 AI 设计提示词推荐给更多人。加入后获得专属邀请链接与邀请码，好友通过你的链接注册并付费，你就能拿到推广佣金，每月结算。</p>
      </div>
    </div>
    ${advLevelsHtml(data.levels)}
    <div class="adv-join-grid">
      <section class="cr-card adv-form-card">
        <h2>${ico("share")} 加入共创计划</h2>
        <p class="rp-head-hint">填写推广情况与收款信息后即可开通，提交后可在个人中心「共创计划」修改资料。</p>
        ${advProfileFormHtml({ realName: u.nickname || "", contactEmail: u.email || "" }, opt)}
        <label class="cr-consent"><input type="checkbox" id="adv-agree"><span>我已阅读并同意 <a href="/advocate-terms" target="_blank" rel="noopener">《共创计划推广协议》</a>，保证真实推广、不刷单。</span></label>
        <div class="adv-form-actions"><button id="adv-join-btn" class="btn btn-primary" type="button" onclick="advJoin()">${ico("check")} 提交并开通</button></div>
      </section>
      <aside class="cr-card adv-rules">
        <h3>计划规则</h3>
        <ol>
          <li><strong>推广佣金</strong>：每笔订单实付金额的 50% 归你，所有共创伙伴同一比例，入驻即享，不设门槛。</li>
          <li><strong>有效订单</strong>：被邀请用户通过你的邀请码注册并完成付费（积分包、永久订阅）；仅注册不计佣。</li>
          <li><strong>永久绑定</strong>：被邀请用户在注册时绑定你，后续充值、永久订阅都计入佣金。</li>
          <li><strong>月结打款</strong>：每月月底结算上一个月的佣金，通过支付宝打款到你填写的账号。</li>
          <li><strong>退款与风控</strong>：订单退款对应佣金作废，已结算的在后续佣金中扣回；刷单、自邀等违规取消资格。</li>
        </ol>
        <p class="rp-head-hint">佣金按付费订单实付金额计算；用积分解锁模板属于站内积分消耗，不再重复计佣。</p>
      </aside>
    </div>
  </section>`;
}
function advCommStatusHtml(c) {
  if (c.kind === "clawback") return `<span class="adv-st adv-st-warn">退款扣回${c.status === "settled" ? " · 已结算" : " · 待冲抵"}</span>`;
  if (c.status === "void") return `<span class="adv-st adv-st-muted">已退款作废</span>`;
  if (c.status === "settled") return `<span class="adv-st adv-st-ok">已结算</span>`;
  return `<span class="adv-st adv-st-warn">待结算</span>`;
}
function renderAdvDash(data) {
  setTitle("共创计划");
  const u = state.user || {};
  const p = data.profile || {};
  const st = data.stats || {};
  const opt = advOptionsHtml(data);
  const frozen = p.status === "frozen";
  const revoked = p.status === "revoked";
  const statusTip = frozen
    ? "你的共创计划佣金已冻结，期间不产生新佣金且暂停结算；如有疑问请联系客服。"
    : revoked
      ? "你的共创计划资格已取消，不再产生新佣金；如有疑问请联系客服。"
      : "";
  const commRows = (data.commissions || [])
    .map(
      (c) => `<tr>
      <td class="muted" data-label="时间">${esc(fmtDateTime(c.time))}</td>
      <td data-label="被邀请用户">${esc(c.buyer || "—")}</td>
      <td data-label="订单">${esc(c.orderName || "—")}</td>
      <td data-label="实付金额">${c.kind === "clawback" ? "—" : advMoney(c.orderAmountCents)}</td>
      <td data-label="比例">${c.kind === "clawback" ? "—" : `${esc(c.rate)}%`}</td>
      <td class="adv-amt${c.amountCents < 0 ? " adv-neg" : ""}" data-label="佣金">${advMoney(c.amountCents)}</td>
      <td data-label="状态">${advCommStatusHtml(c)}</td>
    </tr>`,
    )
    .join("");
  const settleRows = (data.settlements || [])
    .map(
      (s) => `<tr>
      <td data-label="结算月份"><strong>${esc(s.month)}</strong></td>
      <td data-label="订单数">${esc(s.orderCount)} 单</td>
      <td class="adv-amt" data-label="结算金额">${advMoney(s.amountCents)}</td>
      <td data-label="状态">${s.status === "paid" ? '<span class="adv-st adv-st-ok">已打款</span>' : '<span class="adv-st adv-st-warn">待打款</span>'}</td>
      <td class="muted" data-label="打款时间">${s.paidAt ? esc(fmtDateTime(s.paidAt)) : "—"}</td>
      <td class="muted" data-label="备注">${esc(s.note || "—")}</td>
    </tr>`,
    )
    .join("");
  const refRows = (data.referrals || [])
    .map(
      (r) => `<tr>
      <td data-label="用户">${esc(r.user || "—")}</td>
      <td class="muted" data-label="注册时间">${esc(fmtDateTime(r.joinedAt))}</td>
      <td data-label="状态">${r.effective ? '<span class="adv-st adv-st-ok">有效成交</span>' : '<span class="adv-st adv-st-muted">已注册 · 未成交</span>'}</td>
    </tr>`,
    )
    .join("");
  const link = advInviteUrl(p.code);
  $("#app").innerHTML = `<section class="adv-page">
    <div class="profile-card adv-head-card">
      <div class="profile-main">
        <div class="avatar avatar-lg">${avatarInner(u)}</div>
        <div>
          <div class="profile-email">${esc(displayName(u))} ${advBadgeHtml(p, true)}</div>
          <div class="profile-email-sub">邀请码 <strong>${esc(p.code)}</strong> · 加入于 ${esc(fmtDateTime(p.joinedAt))}${statusTip ? ` · ${frozen ? "佣金冻结" : "资格已取消"}` : ""}</div>
          <div class="profile-tags">
            ${statusTip ? `<span class="tag tag-warm">${frozen ? "佣金已冻结" : "资格已取消"}</span>` : '<span class="tag tag-success">计划进行中</span>'}
            <span class="adv-lv-chip on">统一 50% 返佣</span>
          </div>
        </div>
      </div>
      <div class="adv-rate-box"><span>当前返佣比例</span><strong>${esc(p.rate || 50)}%</strong><small>${esc(p.levelName || "共创伙伴")}</small></div>
    </div>
    ${statusTip ? `<p class="notice adv-status-note">${esc(statusTip)}</p>` : ""}
    <div class="stat-grid adv-stats">
      <div class="stat-card"><div class="stat-top"><span>已邀请注册</span><i class="stat-ico">${ico("user")}</i></div><strong>${esc(st.invited)}</strong><small>通过你的邀请码注册</small></div>
      <div class="stat-card"><div class="stat-top"><span>有效成交用户</span><i class="stat-ico">${ico("check")}</i></div><strong>${esc(st.effective)}</strong><small>至少完成一笔付费订单</small></div>
      <div class="stat-card"><div class="stat-top"><span>待结算佣金</span><i class="stat-ico">${ico("clock")}</i></div><strong>${advMoney(st.pendingCents)}</strong><small>每月月底结算上月</small></div>
      <div class="stat-card"><div class="stat-top"><span>已结算佣金</span><i class="stat-ico">${ico("coin")}</i></div><strong>${advMoney(st.settledCents)}</strong><small>已生成结算单</small></div>
    </div>
    <section class="cr-card adv-invite-card">
      <div class="adv-sec-head"><h2>${ico("share")} 我的专属邀请</h2><span class="rp-head-hint">被邀请用户注册时填写邀请码或打开你的链接即可永久绑定，每笔付费订单返佣 50%</span></div>
      <div class="adv-invite-grid">
        <div class="adv-invite-field"><label>邀请链接</label><div class="adv-copy-row"><input id="adv-link" readonly value="${esc(link)}" aria-label="专属邀请链接" onclick="this.select()"><button type="button" class="btn btn-primary" onclick="advCopyLink()">${ico("copy")} 复制链接</button></div></div>
        <div class="adv-invite-field"><label>邀请码</label><div class="adv-copy-row"><input id="adv-code" readonly value="${esc(p.code)}" aria-label="邀请码" onclick="this.select()"><button type="button" class="btn btn-ghost" onclick="advCopyCode()">${ico("copy")} 复制邀请码</button></div></div>
      </div>
    </section>
    <section class="cr-card">
      <div class="adv-sec-head"><h2>${ico("coin")} 佣金明细</h2><span class="rp-head-hint">每笔付费订单按实付金额 50% 返佣；退款订单会作废或在次月扣回</span></div>
      ${
        data.commissions && data.commissions.length
          ? `<div class="card-table"><div class="table-wrap"><table>
        <thead><tr><th>时间</th><th>被邀请用户</th><th>订单</th><th>实付金额</th><th>比例</th><th>佣金</th><th>状态</th></tr></thead>
        <tbody>${commRows}</tbody></table></div></div>`
          : emptyState("coin", "还没有佣金记录", "分享邀请链接给好友，好友注册并充值或订阅后，佣金会显示在这里")
      }
    </section>
    <section class="cr-card">
      <div class="adv-sec-head"><h2>${ico("clock")} 结算记录</h2><span class="rp-head-hint">每月月底结算上一个月的佣金，打款至你的支付宝账号</span></div>
      ${
        data.settlements && data.settlements.length
          ? `<div class="card-table"><div class="table-wrap"><table>
        <thead><tr><th>结算月份</th><th>订单数</th><th>结算金额</th><th>状态</th><th>打款时间</th><th>备注</th></tr></thead>
        <tbody>${settleRows}</tbody></table></div></div>`
          : emptyState("clock", "暂无结算记录", "每月月底会结算上一个月的待结算佣金，生成结算单后会显示在这里")
      }
    </section>
    <section class="cr-card">
      <div class="adv-sec-head"><h2>${ico("user")} 我的邀请</h2><span class="rp-head-hint">共 ${esc(st.invited)} 人通过你的邀请码注册，其中 ${esc(st.effective)} 人已有效成交</span></div>
      ${
        data.referrals && data.referrals.length
          ? `<div class="card-table"><div class="table-wrap"><table>
        <thead><tr><th>用户</th><th>注册时间</th><th>状态</th></tr></thead>
        <tbody>${refRows}</tbody></table></div></div>`
          : emptyState("user", "还没有邀请记录", "复制上方邀请链接发给好友，对方注册后就会出现在这里")
      }
    </section>
    <section class="cr-card adv-profile-edit">
      <div class="adv-sec-head"><h2>${ico("edit")} 推广资料与收款信息</h2><span class="rp-head-hint">推广渠道、量级等用于审核与运营参考；收款信息用于每月支付宝打款，请保证账号与实名一致</span></div>
      ${advProfileFormHtml(p, opt)}
      <div class="adv-form-actions"><button id="adv-save-btn" class="btn btn-primary" type="button" onclick="advSaveProfile()">${ico("check")} 保存资料</button></div>
    </section>
  </section>`;
}
async function advJoin() {
  const agree = document.getElementById("adv-agree");
  if (!agree || !agree.checked) return toast("请先阅读并勾选同意《共创计划推广协议》", "warn");
  const f = advReadForm();
  const bad = advValidateForm(f);
  if (bad) return toast(bad, "err");
  const btn = document.getElementById("adv-join-btn");
  if (btn) {
    btn.disabled = true;
    btn.textContent = "提交中…";
  }
  try {
    const data = await api("/api/advocate/join", { method: "POST", body: f });
    state.adv = data;
    if (state.user && data.profile) {
      state.user.advocate = { code: data.profile.code, level: data.profile.level, levelName: data.profile.levelName, status: data.profile.status };
    }
    renderAdvocatePage(data);
    scrollTo(0, 0);
    toast("已开通共创计划（50% 返佣），专属邀请码已生成", "ok");
  } catch (e) {
    if (e.status === 401) return goLogin("/advocate");
    toast(e.message, "err");
    if (btn) {
      btn.disabled = false;
      btn.innerHTML = `${ico("check")} 提交并开通`;
    }
  }
}
async function advSaveProfile() {
  const f = advReadForm();
  const bad = advValidateForm(f);
  if (bad) return toast(bad, "err");
  const btn = document.getElementById("adv-save-btn");
  if (btn) {
    btn.disabled = true;
    btn.textContent = "保存中…";
  }
  try {
    const data = await api("/api/advocate", { method: "POST", body: f });
    state.adv = data;
    const y = window.scrollY || 0;
    renderAdvocatePage(data);
    scrollTo(0, y);
    toast("资料已保存", "ok");
  } catch (e) {
    if (e.status === 401) return goLogin("/advocate");
    toast(e.message, "err");
    if (btn) {
      btn.disabled = false;
      btn.innerHTML = `${ico("check")} 保存资料`;
    }
  }
}

/* ---------------- 投稿：提交模板，审核通过得积分 ---------------- */

function crS() {
  if (!state.creator) {
    state.creator = { subs: null, loadingSubs: false, items: [crBlankItem()], cat: "", ratio: "", tags: "", note: "", cover: "", points: "", contact: null, submitting: false, uploading: 0 };
  }
  return state.creator;
}
function crBlankItem() {
  return { title: "", image: "", promptZh: "", promptEn: "", params: "", tips: "" };
}
function crDraft() {
  return {
    title: ($("#cr-title")?.value || "").trim(),
    cat: $("#cr-cat")?.value || "",
    ratio: $("#cr-ratio")?.value || "",
    tags: $("#cr-tags")?.value || "",
    note: $("#cr-note")?.value || "",
    points: ($("#cr-points")?.value || "").trim(),
    cover: ($("#cr-cover")?.value || "").trim(),
    contactName: ($("#cr-contact-name")?.value || "").trim(),
    contactEmail: ($("#cr-contact-email")?.value || "").trim(),
    contactPhone: ($("#cr-contact-phone")?.value || "").trim(),
    contactWechat: ($("#cr-contact-wechat")?.value || "").trim(),
    items: [...document.querySelectorAll("#cr-items .cr-item")].map((el) => ({
      title: (el.querySelector(".cr-i-title")?.value || "").trim(),
      image: (el.querySelector(".cr-i-image")?.value || "").trim(),
      promptZh: el.querySelector(".cr-i-zh")?.value || "",
      promptEn: el.querySelector(".cr-i-en")?.value || "",
    })),
  };
}
function crStatusBadge(st) {
  const map = { pending: ["待审核", "pending"], approved: ["已通过", "approved"], rejected: ["未通过", "rejected"] };
  const [label, cls] = map[st] || map.pending;
  return `<span class="cr-status ${cls}">${label}</span>`;
}
function crSubsHtml() {
  const c = crS();
  if (c.loadingSubs && c.subs === null) return `<div class="cr-empty">正在加载你的投稿…</div>`;
  const list = c.subs || [];
  if (!list.length) return `<div class="cr-empty">还没有提交过模板。提交一套经过你验证的作品，审核通过可获得 50–100 积分。</div>`;
  return list
    .map(
      (s) => `<div class="cr-sub">
        <div class="cr-sub-head"><strong>${esc(s.title)}</strong>${crStatusBadge(s.status)}</div>
        <p class="cr-sub-meta">${esc(s.catName || s.cat || "未分类")} · ${s.items.length} 张图${s.ratio ? ` · ${esc(s.ratio)}` : ""} · ${fmtDateTime(s.createdAt)}${
          s.status === "approved" ? ` · 获得 <b>${s.pointsAwarded}</b> 积分` : ""
        }</p>
        ${s.status === "rejected" && s.rejectReason ? `<p class="cr-reject">未通过原因：${esc(s.rejectReason)}</p>` : ""}
        ${s.items.length ? `<div class="cr-sub-items">${s.items.slice(0, 8).map((it) => `<img src="${esc(mediaUrl(it.image))}" alt="" loading="lazy">`).join("")}</div>` : ""}
      </div>`,
    )
    .join("");
}
function fmtDateTime(ms) {
  if (!ms) return "";
  const d = new Date(Number(ms));
  if (Number.isNaN(d.getTime())) return "";
  const p = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
}
function crItemHtml(it, i) {
  const src = mediaUrl(it.image || "");
  return `<div class="cr-item" data-cr-item>
    <div class="cr-item-head">
      <strong>条目 ${String(i + 1).padStart(2, "0")}</strong>
      <button type="button" class="btn btn-ghost btn-xs" onclick="crRemoveItem(this)">${ico("trash")} 删除</button>
    </div>
    <div class="cr-item-grid">
      <div>
        <div class="cr-img">${src ? `<img src="${esc(src)}" alt="条目图片预览">` : "<span>暂无图片</span>"}</div>
        <div class="cr-img-ops">
          <input type="file" class="cr-i-file" accept="image/jpeg,image/png,image/webp,image/gif,image/avif" hidden onchange="crUploadItem(this)">
          <button type="button" class="btn btn-ghost btn-sm" onclick="this.closest('.cr-item').querySelector('.cr-i-file').click()">${ico("upload")} 上传图片</button>
          <input class="cr-i-image" maxlength="500" placeholder="或粘贴图片链接 https://…" value="${esc(it.image || "")}" oninput="crSyncImage(this)" aria-label="条目图片地址">
        </div>
      </div>
      <div class="cr-fields">
        <label class="field"><span>小标题（可选）</span><input class="cr-i-title" maxlength="60" placeholder="如：封面屏 / 卖点图" value="${esc(it.title || "")}"></label>
        <label class="field"><span>中文提示词 <em>*</em></span><textarea class="cr-i-zh" maxlength="20000" rows="4" placeholder="这张图对应的中文提示词">${esc(it.promptZh || "")}</textarea></label>
        <label class="field"><span>英文提示词（可选）</span><textarea class="cr-i-en" maxlength="20000" rows="2" placeholder="这张图对应的英文提示词">${esc(it.promptEn || "")}</textarea></label>
      </div>
    </div>
  </div>`;
}
function crWriteItems() {
  const c = crS();
  const box = $("#cr-items");
  if (!box) return;
  const list = c.items.length ? c.items : [crBlankItem()];
  box.innerHTML = list.map(crItemHtml).join("");
}
function crPickCover() {
  const f = $("#cr-cover-file");
  if (f) f.click();
}
function crSyncCover(inp) {
  const box = $("#cr-cover-box");
  if (!box) return;
  const v = String((inp && inp.value) || "").trim();
  box.innerHTML = v ? `<img src="${esc(mediaUrl(v))}" alt="封面预览">` : `<span>${ico("image")} 点击上传封面</span>`;
}
function crClearCover() {
  const inp = $("#cr-cover");
  if (inp) inp.value = "";
  const box = $("#cr-cover-box");
  if (box) box.innerHTML = `<span>${ico("image")} 点击上传封面</span>`;
  crS().cover = "";
}
async function crUploadCover(input) {
  const file = input && input.files && input.files[0];
  if (input) input.value = "";
  if (!file) return;
  if (!COVER_TYPES.includes(file.type)) return toast("仅支持 JPG / PNG / WebP / GIF / AVIF 图片", "err");
  if (file.size > COVER_MAX_BYTES) return toast("图片不能超过 5MB", "err");
  if (!state.user) {
    toast("请先登录再上传图片", "warn");
    goLogin("/create");
    return;
  }
  const fd = new FormData();
  fd.append("file", file);
  const box = $("#cr-cover-box");
  if (box) box.classList.add("uploading");
  try {
    const res = await api("/api/creator/upload", { method: "POST", body: fd });
    const inp = $("#cr-cover");
    if (inp) inp.value = res.url;
    crSyncCover({ value: res.url });
    toast("封面上传成功", "ok");
  } catch (e) {
    if (e.status === 401) return goLogin("/create");
    toast(e.message, "err");
  } finally {
    if (box) box.classList.remove("uploading");
  }
}
function crSyncImage(inp) {
  const cell = inp.closest(".cr-item").querySelector(".cr-img");
  const v = String(inp.value || "").trim();
  cell.innerHTML = v ? `<img src="${esc(mediaUrl(v))}" alt="">` : "<span>暂无图片</span>";
}
async function crUploadItem(input) {
  const file = input && input.files && input.files[0];
  if (input) input.value = "";
  if (!file) return;
  if (!COVER_TYPES.includes(file.type)) return toast("仅支持 JPG / PNG / WebP / GIF / AVIF 图片", "err");
  if (file.size > COVER_MAX_BYTES) return toast("图片不能超过 5MB", "err");
  if (!state.user) {
    toast("请先登录再上传图片", "warn");
    goLogin("/create");
    return;
  }
  const item = input.closest(".cr-item");
  const urlInput = item && item.querySelector(".cr-i-image");
  const btn = item && item.querySelector(".cr-img-ops .btn");
  if (btn) btn.disabled = true;
  const fd = new FormData();
  fd.append("file", file);
  try {
    const res = await api("/api/creator/upload", { method: "POST", body: fd });
    if (urlInput) urlInput.value = res.url;
    if (item) item.querySelector(".cr-img").innerHTML = `<img src="${esc(mediaUrl(res.url))}" alt="">`;
    toast("图片上传成功", "ok");
  } catch (e) {
    if (e.status === 401) return goLogin("/create");
    toast(e.message, "err");
  } finally {
    if (btn) btn.disabled = false;
  }
}
function crAddItem() {
  const c = crS();
  c.items = crDraft().items;
  if (c.items.length >= 30) return toast("最多提交 30 条", "warn");
  c.items.push(crBlankItem());
  crWriteItems();
  const last = document.querySelector("#cr-items .cr-item:last-child");
  if (last) last.scrollIntoView({ behavior: "smooth", block: "nearest" });
}
function crRemoveItem(btn) {
  const c = crS();
  const items = crDraft().items;
  const card = btn.closest(".cr-item");
  const idx = [...document.querySelectorAll("#cr-items .cr-item")].indexOf(card);
  if (idx < 0) return;
  if (items.length <= 1) items[0] = crBlankItem();
  else items.splice(idx, 1);
  c.items = items;
  crWriteItems();
}
async function crSubmit() {
  const c = crS();
  if (c.submitting) return;
  if (!state.user || !state.token) {
    toast("请先登录后再提交模板", "warn");
    return goLogin("/create");
  }
  const agree = $("#cr-agree");
  if (!agree || !agree.checked) return toast("请先阅读并勾选同意《投稿与授权协议》", "warn");
  const d = crDraft();
  if (!d.title) return toast("请填写模板标题", "err");
  if (!d.cat) return toast("请选择分类", "err");
  const pts = Number(d.points);
  if (!d.points || !Number.isInteger(pts) || pts < 1 || pts > 99999) return toast("请填写 1–99999 的整数积分价格", "err");
  if (!d.contactName) return toast("请填写联系人姓名", "err");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(d.contactEmail)) return toast("请填写正确的联系邮箱", "err");
  if (!d.contactPhone && !d.contactWechat) return toast("请至少填写联系电话或微信号，方便审核时联系你", "err");
  if (d.contactPhone && !/^[0-9+\-\s()]{5,20}$/.test(d.contactPhone)) return toast("联系电话格式不正确", "err");
  const items = d.items.filter((it) => it.image || it.promptZh.trim() || it.title || it.promptEn || it.params || it.tips);
  if (!items.length) return toast("至少填写 1 条带图片和中文提示词的条目", "err");
  for (let i = 0; i < items.length; i++) {
    if (!items[i].image) return toast(`第 ${i + 1} 条缺少图片`, "err");
    if (!items[i].promptZh.trim()) return toast(`第 ${i + 1} 条缺少中文提示词`, "err");
  }
  c.submitting = true;
  const btn = $("#cr-submit");
  if (btn) { btn.disabled = true; btn.textContent = "提交中…"; }
  try {
    await api("/api/creator/submissions", {
      method: "POST",
      body: {
        title: d.title,
        cat: d.cat,
        ratio: d.ratio,
        tags: d.tags,
        note: d.note,
        cover: d.cover,
        points: pts,
        contactName: d.contactName,
        contactEmail: d.contactEmail,
        contactPhone: d.contactPhone,
        contactWechat: d.contactWechat,
        items,
      },
    });
    toast("已提交，等待审核", "ok");
    c.items = [crBlankItem()];
    c.cover = "";
    c.points = "";
    c.contact = null;
    c.subs = null;
    creatorPage(true);
    crLoadSubs();
  } catch (e) {
    if (e.status === 401) return goLogin("/create");
    toast(e.message, "err");
  } finally {
    c.submitting = false;
    const b = $("#cr-submit");
    if (b) { b.disabled = false; b.textContent = "提交审核"; }
  }
}
async function crLoadSubs() {
  const c = crS();
  if (!state.user || !state.token) {
    c.subs = [];
    const box = $("#cr-subs");
    if (box) box.innerHTML = `<div class="cr-empty">登录后可查看你提交过的模板和审核进度。</div>`;
    return;
  }
  c.loadingSubs = true;
  try {
    const res = await api("/api/creator/submissions");
    c.subs = (res && res.submissions) || [];
  } catch (e) {
    c.subs = c.subs || [];
    toast(e.message, "err");
  } finally {
    c.loadingSubs = false;
    const box = $("#cr-subs");
    if (box) box.innerHTML = crSubsHtml();
  }
}
function creatorPage(keepDraft = false) {
  const seq = ++state.routeSeq;
  setTitle("投稿得积分");
  const c = crS();
  const cats = (state.catalog && state.catalog.categories) || [];
  const ratios = RATIO_PRESETS.map(([v, label]) => `<option value="${esc(v)}" ${c.ratio === v ? "selected" : ""}>${esc(label)}</option>`).join("");
  const ct = c.contact || { name: (state.user && state.user.nickname) || "", email: (state.user && state.user.email) || "", phone: "", wechat: "" };
  const coverVal = c.cover || "";
  $("#app").innerHTML = `<section class="cr-page">
    <div class="page-head cr-head">
      <div>
        <h1>投稿得积分</h1>
        <p>把你验证过的整组模板提交上来，审核通过即可获得 50–100 积分，积分可直接用来解锁站内模板。</p>
      </div>
    </div>
    ${
      !state.user
        ? `<div class="cr-card cr-login-tip"><p>提交和查看审核进度需要先登录，登录后积分会发到你的账号。</p><a class="btn btn-primary" href="${esc(loginHref("/create"))}">登录后投稿</a></div>`
        : ""
    }
    <div class="cr-layout">
      <div class="cr-main">
        <section class="cr-card">
          <h2>${ico("upload")} 提交新模板</h2>
          <div class="cr-form">
            <label class="field span-2"><span>模板标题 <em>*</em></span><input id="cr-title" maxlength="100" placeholder="如：新中式长图风详情页·9屏模板组" value="${esc(keepDraft ? c.title || "" : "")}"></label>
            <label class="field"><span>分类 <em>*</em></span><select id="cr-cat" onchange="crOnCatChange(this.value)"><option value="">请选择分类</option>${cats.map((x) => `<option value="${esc(x.id)}" ${c.cat === x.id ? "selected" : ""}>${esc((x.icon ? x.icon + " " : "") + x.name)}</option>`).join("")}</select></label>
            <label class="field"><span>展示比例</span><select id="cr-ratio"><option value="">按原图比例</option>${ratios}</select></label>
            <label class="field"><span>积分价格 <em>*</em> <small class="field-hint">整组解锁价，审核时平台可按内容调整</small></span><input id="cr-points" type="number" min="1" max="99999" step="1" required placeholder="如：60" value="${esc(c.points || "")}"></label>
            <label class="field"><span>标签 <small class="field-hint">可选 · 逗号或空格分隔，最多 10 个</small></span><input id="cr-tags" maxlength="200" placeholder="如：详情页, 新中式, 食品饮料" value="${esc(keepDraft ? c.tags || "" : "")}"></label>
            <label class="field span-2"><span>补充说明 <small class="field-hint">可选</small></span><textarea id="cr-note" rows="2" maxlength="1000" placeholder="如：测试用的模型、参数、适合什么产品、注意事项">${esc(keepDraft ? c.note || "" : "")}</textarea></label>
            <div class="span-2 cr-form-sep">联系方式 <small>仅管理员审核时可见，不会公开展示；用于审核结果与上架沟通</small></div>
            <label class="field"><span>姓名 <em>*</em></span><input id="cr-contact-name" maxlength="30" placeholder="怎么称呼你" value="${esc(ct.name || "")}"></label>
            <label class="field"><span>邮箱 <em>*</em></span><input id="cr-contact-email" type="email" maxlength="100" placeholder="name@example.com" value="${esc(ct.email || "")}"></label>
            <label class="field"><span>电话 <small class="field-hint">或微信至少填一个</small></span><input id="cr-contact-phone" maxlength="20" placeholder="手机或座机" value="${esc(ct.phone || "")}"></label>
            <label class="field"><span>微信号</span><input id="cr-contact-wechat" maxlength="40" placeholder="微信号" value="${esc(ct.wechat || "")}"></label>
          </div>
          <div class="cr-cover-field">
            <div class="cr-cover-box" id="cr-cover-box" role="button" tabindex="0" onclick="crPickCover()" onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();crPickCover();}">${
              coverVal ? `<img src="${esc(mediaUrl(coverVal))}" alt="封面预览">` : `<span>${ico("image")} 点击上传封面</span>`
            }</div>
            <input type="file" id="cr-cover-file" accept="image/jpeg,image/png,image/webp,image/gif,image/avif" hidden onchange="crUploadCover(this)">
            <div class="cr-cover-side">
              <div class="cr-img-ops">
                <button type="button" class="btn btn-ghost btn-sm" onclick="crPickCover()">${ico("upload")} 选择封面图</button>
                <button type="button" class="btn btn-ghost btn-sm" onclick="crClearCover()">移除</button>
              </div>
              <input id="cr-cover" maxlength="500" placeholder="或粘贴图片链接 https://…" value="${esc(coverVal)}" oninput="crSyncCover(this)" aria-label="封面图地址">
              <p class="rp-head-hint">可选：和后台一致，封面留空时自动取本组前 4 张条目图拼成 2×2 封面；支持 JPG / PNG / WebP / GIF / AVIF，单张 ≤ 5MB。</p>
            </div>
          </div>
          <div id="cr-items" style="margin-top:16px"></div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-top:4px">
            <button type="button" class="btn btn-ghost btn-sm" onclick="crAddItem()">${ico("plus")} 添加一个条目</button>
            <span class="rp-head-hint">每条 = 1 张图 + 对应的中英文提示词</span>
          </div>
          <label class="cr-consent"><input type="checkbox" id="cr-agree"><span>我已阅读并同意 <a href="/contribution" target="_blank" rel="noopener">《投稿与授权协议》</a>，保证投稿为本人原创或已获授权，并授权 LunaSol 展示、整理与打包销售。</span></label>
          <div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin-top:14px">
            <button type="button" id="cr-submit" class="btn btn-primary" onclick="crSubmit()">${ico("check")} 提交审核</button>
            <span class="rp-head-hint">审核通过后积分自动到账；未通过会附上原因，可修改后重新提交</span>
          </div>
        </section>
        <section class="cr-card" style="margin-top:14px">
          <h2>${ico("clock")} 我的投稿</h2>
          <div id="cr-subs">${crSubsHtml()}</div>
        </section>
      </div>
      <aside class="cr-side">
        <div class="cr-card">
          <h3>投稿规则</h3>
          <div class="cr-rule">
            <ol>
              <li>整组提交：至少 1 条，每条要有图片和中文提示词；建议一组 3 张以上。</li>
              <li>必须原创或有权使用：不能有品牌 logo、明星肖像、他人作品或水印。</li>
              <li>审核通过后获得 <b>50–100 积分</b>，按整组质量与完整度评定，积分不可提现。</li>
              <li>投稿即视为同意 <a href="/contribution" style="color:var(--brand-dark);font-weight:600">《投稿与授权协议》</a>，授权 LunaSol 展示、整理、打包销售，平台会注明作者昵称。</li>
              <li>提交时请填写真实姓名、邮箱以及电话或微信（仅管理员可见），方便审核与上架沟通。</li>
              <li>待审核最多同时 5 份，每天最多提交 3 份；审核结果会显示在「我的投稿」。</li>
            </ol>
          </div>
        </div>
        <div class="cr-card">
          <h3>不会写提示词？</h3>
          <p class="cr-rule">可以先用<a href="/replace" style="color:var(--brand-dark);font-weight:600">替换器</a>把你的产品信息存好，再套用模板里的写法整理成自己的提示词。</p>
        </div>
      </aside>
    </div>
  </section>`;
  crWriteItems();
  crLoadSubs();
  if (seq !== state.routeSeq) return;
}
function crOnCatChange(v) {
  crS().cat = v;
}

async function route() {
  if (!state.ready) return;
  stopOrderPoll();
  const { seg, q, head } = currentRoute();
  if (!["login", "register", "reset-password"].includes(head)) {
    clearInterval(state.codeTimer);
    state.codeTimer = null;
  }
  closeMenu();
  authbar();
  if (head !== "pay") state.payPrefetch = "";
  if (head !== "login") state.loginNext = "";
  if (head !== "reset-password") state.resetNext = "";
  if (head !== "register") state.registerNext = "";
  if (head === "category") {
    const id = q.get("id") || seg[1] || "all";
    category(decodeRouteSeg(id) || "all", q.get("q") || "", q.get("sort") || "hot", q.get("tag") || "");
  } else if (head === "template") detail(decodeRouteSeg(q.get("id") || seg[1] || ""));
  else if (head === "pricing") pricingPage();
  else if (head === "pay") payPage(decodeRouteSeg(q.get("order") || seg[1] || ""));
  else if (head === "login") login(q.get("next") || "", q.get("mode") || "");
  else if (head === "register") registerPage(q.get("next") || "");
  else if (head === "reset-password") resetPasswordPage(q.get("next") || "");
  else if (head === "me") me(q.get("order") || "");
  else if (head === "account") accountPage();
  else if (head === "admin") admin();
  else if (head === "about") aboutPage();
  else if (head === "replace") replacePage(q);
  else if (head === "create") creatorPage();
  else if (head === "advocate") advocatePage();
  else if (["terms", "privacy", "refund", "disclaimer", "contribution", "ip", "advocate-terms"].includes(head)) legalPage(head);
  else home();
  scrollTo(0, 0);
}

/* ---------------- 启动与首屏缓存 ---------------- */

const CATALOG_CACHE_KEY = "lunasol_catalog_v2";
const LOGIN_ROUTES = ["me", "account", "admin", "create", "pay", "advocate"];
const CATALOG_ROUTES = ["", "category", "pricing", "replace", "about"];
function routeHead() {
  return currentRoute().head;
}
function readCatalogCache() {
  try {
    const raw = localStorage.getItem(CATALOG_CACHE_KEY);
    if (!raw) return null;
    const o = JSON.parse(raw);
    if (!o || !o.data || !Array.isArray(o.data.templates) || !Array.isArray(o.data.categories)) return null;
    if (Date.now() - Number(o.ts || 0) > 7 * 86400000) return null;
    return o.data;
  } catch {
    return null;
  }
}
function saveCatalogCache(data) {
  try {
    localStorage.setItem(CATALOG_CACHE_KEY, JSON.stringify({ ts: Date.now(), data }));
  } catch {
    /* 隐私模式等写入失败忽略 */
  }
}
// 登录态/新目录到达后，只对能廉价重绘的目录型页面做一次原地刷新，并保留滚动位置
function softRerender() {
  if (!CATALOG_ROUTES.includes(routeHead())) return;
  const y = window.scrollY || 0;
  const h = location.pathname + location.search;
  route();
  if (location.pathname + location.search === h) scrollTo(0, y);
}
let bootMeTask = null;
function applyMeResult(res) {
  if (res && res.user) {
    const wasNull = !state.user;
    state.user = res.user;
    state.meAt = Date.now();
    authbar();
    if (wasNull) softRerender();
  }
}
function kickMe() {
  if (!state.token) return Promise.resolve(null);
  if (bootMeTask) return bootMeTask;
  // 直接进入个人中心时，启动流程顺便刷新待支付订单（个人中心页就不用再等一次）
  bootMeTask = api("/api/me" + (routeHead() === "me" ? "?orders=refresh" : ""))
    .then(applyMeResult)
    .catch(() => null)
    .finally(() => {
      bootMeTask = null;
    });
  return bootMeTask;
}
let catalogRefreshing = false;
async function refreshCatalogInBackground() {
  if (catalogRefreshing) return;
  catalogRefreshing = true;
  try {
    const fresh = await api("/api/catalog");
    if (fresh && Array.isArray(fresh.templates)) {
      const changed = JSON.stringify(fresh) !== JSON.stringify(state.catalog);
      state.catalog = fresh;
      saveCatalogCache(fresh);
      if (changed) softRerender();
    }
  } catch {
    /* 后台刷新失败：继续使用缓存数据 */
  } finally {
    catalogRefreshing = false;
  }
}

function bootSkeleton() {
  const ratios = ["3/4", "1/1", "3/4", "4/3", "1/1", "3/4", "1/1", "3/4"];
  const cards = ratios
    .map(
      (r) =>
        `<div class="card sk-card"><div class="sk sk-cover" style="aspect-ratio:${r};border-radius:0"></div><div class="card-body"><span class="sk sk-line w60"></span><span class="sk sk-line w80"></span><span class="sk sk-line" style="width:45%;margin-bottom:0"></span></div></div>`,
    )
    .join("");
  return `<div class="page-head center boot-skel-head"><span class="sk sk-line" style="width:120px;height:22px;margin:0 auto 18px"></span><span class="sk sk-line title" style="margin:0 auto 16px"></span><span class="sk sk-line w60" style="margin:0 auto"></span></div>
    <div class="grid boot-skel-grid">${cards}</div>
    <p class="boot-slow" id="boot-slow-tip" hidden>当前网络加载较慢，正在自动重试；如长时间无响应，请检查网络后刷新页面。</p>`;
}

// 目录接口：国内网络访问海外接口偶发很慢，这里单次 12 秒超时并自动重试一次
async function fetchCatalogBoot() {
  let lastErr = null;
  for (let i = 0; i < 2; i++) {
    try {
      return await api("/api/catalog", { timeoutMs: 12000 });
    } catch (e) {
      lastErr = e;
      if (i === 0) await new Promise((r) => setTimeout(r, 700));
    }
  }
  throw lastErr;
}

async function boot() {
  normalizeLegacyHash();
  captureRefFromUrl();
  // 兼容旧路径 /templates/12/ 直接访问：转成模板详情路径
  const pathHit = location.pathname.match(/^\/templates\/(\d+)\/?$/);
  if (pathHit) history.replaceState(null, "", "/template?id=" + pathHit[1]);
  const head = routeHead();
  const needsUser = LOGIN_ROUTES.includes(head);
  const cache = readCatalogCache();
  // 1) 有本地目录缓存且不是需要登录态的页面：立即渲染；目录与登录态都在后台静默刷新，不阻塞首屏
  if (cache && !needsUser) {
    state.catalog = cache;
    state.ready = true;
    route();
    refreshCatalogInBackground();
    kickMe();
    return;
  }
  // 2) 需要登录态的页面（个人中心/后台/上传/付款）：先拿到登录用户再渲染，避免误跳登录页；与目录并行
  if (needsUser && state.token) kickMe();
  if (cache) {
    if (needsUser) await bootMeTask;
    state.catalog = cache;
    state.ready = true;
    route();
    refreshCatalogInBackground();
    return;
  }
  // 3) 首次访问没有缓存：先渲染骨架屏（不再整页转圈干等），同时等目录接口；登录类页面仍先等登录态
  if (needsUser) $("#app").innerHTML = `<div class="boot-loading"><span class="spinner"></span><p>正在加载 LunaSol…</p></div>`;
  else $("#app").innerHTML = bootSkeleton();
  const slowTimer = setTimeout(() => {
    const tip = $("#boot-slow-tip");
    if (tip) tip.hidden = false;
  }, 4500);
  try {
    const catalog = await fetchCatalogBoot();
    clearTimeout(slowTimer);
    state.catalog = catalog;
    saveCatalogCache(catalog);
    state.ready = true;
    if (needsUser) await bootMeTask;
    route();
    if (!needsUser) kickMe();
  } catch (e) {
    clearTimeout(slowTimer);
    // 协议页不依赖接口数据，接口异常时仍可阅读
    if (["about", "terms", "privacy", "refund", "disclaimer", "contribution", "ip", "advocate-terms"].includes(head)) {
      state.ready = true;
      route();
      return;
    }
    $("#app").innerHTML = errorCard(
      "暂时无法连接服务",
      `${e.message || "请稍后重试"}。海外接口在部分国内网络下会较慢，请检查网络后重试。`,
      '<button class="btn btn-primary" onclick="boot()">重新加载</button>',
    );
  }
}

/* ---------------- 图片加载失败自动重试 ---------------- */
// 网络抖动时图片偶发加载失败（显示裂图），这里自动带重试标记重新请求最多 2 次；
// 仍失败则隐藏裂图图标，点击该图片区域可手动重新加载
const IMG_RETRY_MAX = 2;
function imgRetrySrc(base, n) {
  const clean = String(base || "").split(/[?&]_r=/)[0];
  return clean + (clean.includes("?") ? "&" : "?") + "_r=" + n;
}
document.addEventListener(
  "error",
  (e) => {
    const img = e.target;
    if (!img || img.tagName !== "IMG") return;
    const base = img.dataset.origSrc || (img.dataset.origSrc = img.getAttribute("src") || "");
    if (!base || base.startsWith("data:")) return;
    const n = Number(img.dataset.retry || 0);
    if (n >= IMG_RETRY_MAX) {
      img.classList.add("img-failed");
      return;
    }
    img.dataset.retry = String(n + 1);
    setTimeout(() => {
      if (!img.isConnected) return;
      img.src = imgRetrySrc(base, n + 1);
    }, 700 * (n + 1));
  },
  true,
);
document.addEventListener(
  "load",
  (e) => {
    const img = e.target;
    if (!img || img.tagName !== "IMG") return;
    if (img.classList.contains("img-failed")) img.classList.remove("img-failed");
    img.dataset.retry = "0";
  },
  true,
);
document.addEventListener(
  "click",
  (e) => {
    const box = e.target && e.target.closest ? e.target.closest(".collage, .cover, .gallery-viewport, .gallery-thumb, .detail-media") : null;
    if (!box) return;
    const bad = box.querySelectorAll("img.img-failed");
    if (!bad.length) return;
    e.preventDefault();
    e.stopPropagation();
    bad.forEach((img) => {
      img.classList.remove("img-failed");
      img.dataset.retry = "0";
      img.src = imgRetrySrc(img.dataset.origSrc || img.getAttribute("src") || "", Date.now());
    });
  },
  true,
);

addEventListener("popstate", route);
addEventListener("resize", scheduleMasonry);
if (document.fonts && document.fonts.ready) document.fonts.ready.then(scheduleMasonry).catch(() => {});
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
// 站内路由链接拦截：不整页刷新，用 History API 切换路径；修饰键 / 新窗口打开保持浏览器默认行为
document.addEventListener("click", (e) => {
  if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  const a = e.target && e.target.closest ? e.target.closest("a[href]") : null;
  if (!a) return;
  if (a.target === "_blank" || a.hasAttribute("download")) return;
  const href = a.getAttribute("href") || "";
  if (!href.startsWith("/") || href.startsWith("//")) return;
  let u;
  try {
    u = new URL(a.href, location.origin);
  } catch {
    return;
  }
  if (u.origin !== location.origin) return;
  if (/\.(html?|png|jpe?g|webp|gif|svg|ico|css|js|json|xml|txt|webmanifest|pdf)$/i.test(u.pathname)) return;
  const head = u.pathname.split("/").filter(Boolean)[0] || "";
  if (!ROUTE_HEADS.has(head)) return;
  e.preventDefault();
  navigate(u.pathname + u.search);
});
boot();
