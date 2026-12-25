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

function esc(s) {
  return String(s == null ? "" : s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
}
function safeColor(c) {
  return /^#[0-9a-fA-F]{3,8}$/.test(String(c || "")) ? c : "#111827";
}
function toast(m) {
  const t = document.createElement("div");
  t.className = "toast";
  t.textContent = m;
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
function authbar() {
  const u = state.user;
  $("#authbar").innerHTML = u
    ? `<a href="#/me">${esc(u.email)} · ${u.forever ? "永久会员" : u.points + " 积分"}</a>`
    : `<a class="btn" href="#/login">登录</a>`;
  const adminLink = $("#nav-admin");
  if (adminLink) adminLink.style.display = u && u.isAdmin ? "" : "none";
}

function coverBg(t, extra = "") {
  const color = safeColor(t.color);
  return `background:linear-gradient(135deg,${color},${color}99)`;
}
function coverHtml(t, extra = "") {
  const inner = t.cover
    ? `<img src="${esc(t.cover)}" alt="" loading="lazy">`
    : esc(t.icon || "");
  return `<div class="cover ${extra}" style="${coverBg(t)}">${inner}</div>`;
}
function card(t) {
  return `<a class="card" href="#/template/${t.id}">${coverHtml(t)}<div class="b"><h3>${esc(t.title)}</h3><div class="meta"><span>${esc(t.catName)} · ${esc(t.tool)}</span><span class="price">${unlocked(t) ? "已解锁" : t.points + " 积分"}</span></div><div class="meta"><span>解锁 ${t.unlocks}</span><span>收藏 ${t.favs}</span></div></div></a>`;
}
function cats(on) {
  const list = state.catalog.categories;
  return `<div class="cats"><a class="${on === "all" ? "on" : ""}" href="#/category/all">全部</a>${list
    .map((c) => `<a class="${on === c.id ? "on" : ""}" href="#/category/${esc(c.id)}">${esc(c.name)}</a>`)
    .join("")}</div>`;
}
function home() {
  const ts = [...state.catalog.templates].sort((a, b) => b.unlocks - a.unlocks);
  $("#app").innerHTML = `<section class="hero"><h1>设计师的 AI 提示词库</h1><p>主图、详情页、海报、包装……解锁即用，永久订阅 299 元全站畅享</p><div class="search"><input id="q" placeholder="搜索模板，如：主图 / 海报 / 包装"><button class="btn" onclick="location.hash='#/category/all?q='+encodeURIComponent(document.getElementById('q').value)">搜索</button></div></section>${cats(
    "all",
  )}<h2 class="sec">热门模板</h2><div class="grid">${ts.map(card).join("") || "<p>暂无模板</p>"}</div><h2 class="sec">定价</h2>${pricingHtml()}`;
}
function pricingHtml() {
  return `<div class="pricing">${state.catalog.plans
    .map(
      (p) =>
        `<div class="plan ${p.forever ? "hot" : ""}"><h3>${esc(p.name)}</h3><div class="amt">¥${p.price}</div><p>${p.forever ? "解锁全站全部提示词，含后续新增" : "到账 " + p.points + " 积分，单模板 10–50 积分"}</p><button class="btn" onclick="buy('${esc(p.id)}')">支付宝购买</button></div>`,
    )
    .join("")}</div>`;
}
function category(id, q, sort) {
  const found = state.catalog.categories.find((c) => c.id === id);
  let ts = state.catalog.templates.filter(
    (t) => (id === "all" || t.cat === id) && (!q || (t.title + t.catName + t.tool).includes(q)),
  );
  if (sort === "new") ts.sort((a, b) => b.id - a.id);
  else if (sort === "price") ts.sort((a, b) => a.points - b.points);
  else ts.sort((a, b) => b.unlocks - a.unlocks);
  $("#app").innerHTML = `<h2 class="sec">${id === "all" ? "全部模板" : esc((found || {}).name || "")}</h2>${cats(
    id,
  )}<p>排序：<a href="#/category/${esc(id)}?sort=hot">热门</a> · <a href="#/category/${esc(id)}?sort=new">最新</a> · <a href="#/category/${esc(id)}?sort=price">价格</a></p><div class="grid">${
    ts.map(card).join("") || "<p>暂无模板</p>"
  }</div>`;
}

async function detail(id) {
  const seq = ++state.routeSeq;
  $("#app").innerHTML = `<p class="loading">加载中…</p>`;
  let t;
  try {
    t = await api("/api/templates/" + encodeURIComponent(id));
  } catch (e) {
    if (seq !== state.routeSeq) return;
    $("#app").innerHTML = `<div class="box" style="max-width:480px;margin:60px auto;text-align:center"><p>${esc(e.message)}</p><a class="btn ghost" href="#/">返回首页</a></div>`;
    return;
  }
  if (seq !== state.routeSeq) return;
  state.detail = t;
  const un = !t.locked;
  const u = state.user;
  $("#app").innerHTML = `<div class="detail">${coverHtml(t)}<div><h1>${esc(t.title)}</h1><p class="meta"><span>${esc(
    t.catName,
  )} · 适用 ${esc(t.tool)}</span><span>解锁 ${t.unlocks} · 收藏 ${t.favs}</span></p>${
    un
      ? `<h3>中文提示词</h3><div class="prompt">${esc(t.promptZh)}</div><button class="btn" onclick="copyText('zh')">一键复制</button><h3>英文提示词</h3><div class="prompt">${esc(
          t.promptEn,
        )}</div><button class="btn ghost" onclick="copyText('en')">复制英文</button><p>参数：${esc(
          t.params,
        )}</p><p>技巧：${esc(t.tips)}</p>`
      : `<div class="prompt locked" style="text-align:center;padding:36px 18px">🔒 解锁后查看完整中英文提示词、参数与技巧</div><p class="price">${
          t.points
        } 积分解锁，永久可见</p><button class="btn" onclick="unlock(${
          t.id
        })">${u ? "用积分解锁" : "登录后解锁"}</button> <a class="btn ghost" href="#/pricing">299 元永久订阅</a>`
  }<p><button class="btn ghost" onclick="fav(${t.id})">${t.favorited ? "已收藏" : "收藏"}</button></p></div></div>`;
}
function copyText(lang) {
  const t = state.detail;
  if (!t) return;
  const text = lang === "zh" ? t.promptZh : t.promptEn;
  if (!text) return toast("暂无可复制内容");
  navigator.clipboard.writeText(text).then(
    () => toast("已复制"),
    () => toast("复制失败，请手动选择复制"),
  );
}
async function fav(id) {
  if (!state.user) return (location.hash = "#/login");
  try {
    const r = await api("/api/templates/" + id + "/favorite", { method: "POST" });
    const u = state.user;
    u.favs = r.favorited ? [...new Set([...(u.favs || []), id])] : (u.favs || []).filter((x) => x !== id);
    const t = state.catalog.templates.find((x) => x.id === id);
    if (t) t.favs = r.favs;
    toast(r.favorited ? "已收藏" : "已取消收藏");
    if (location.hash.startsWith("#/template/")) detail(id);
    else route();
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

function login() {
  $("#app").innerHTML = `<form class="box" onsubmit="return doLogin(event)"><h2>邮箱登录</h2><p style="color:#888">使用邮箱验证码登录 / 注册</p><input id="email" type="email" required placeholder="邮箱" value="${esc(
    state.lastEmail,
  )}"><div style="display:flex;gap:8px"><input id="code" required placeholder="6 位验证码" maxlength="6" inputmode="numeric" autocomplete="one-time-code"><button type="button" id="sendcode" class="btn ghost" onclick="sendCode()">获取验证码</button></div><button class="btn" style="width:100%">登录 / 注册</button></form>`;
}
async function sendCode() {
  const email = $("#email").value.trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return toast("请输入正确的邮箱");
  const btn = $("#sendcode");
  if (btn.disabled) return;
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
  const email = $("#email").value.trim();
  const code = $("#code").value.trim();
  if (!/^\d{6}$/.test(code)) {
    toast("请输入 6 位验证码");
    return false;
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

async function me(orderId) {
  const seq = ++state.routeSeq;
  clearInterval(state.pollTimer);
  if (!state.user) return (location.hash = "#/login");
  $("#app").innerHTML = `<p class="loading">加载中…</p>`;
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
  const orderRow = (o) =>
    `<tr><td>${esc(o.id)}</td><td>${esc(o.name)}</td><td>¥${esc(o.price)}</td><td>${
      o.status === "paid" ? "已支付" : o.status === "closed" ? "已关闭" : "待支付"
    }</td><td>${esc(o.time)}</td></tr>`;
  $("#app").innerHTML = `<h2 class="sec">个人中心</h2><p>${esc(u.email)} · ${
    u.forever ? "永久会员（全站解锁）" : "积分余额 " + u.points
  }</p>${orderId ? `<p class="notice" id="order-status">正在确认订单 ${esc(orderId)} 的支付结果…</p>` : ""}<p><a class="btn" href="#/pricing">充值 / 订阅</a> <button class="btn ghost" onclick="logout()">退出</button></p><h2 class="sec">已解锁</h2><div class="grid">${
    ts.filter((t) => unlocked(t)).map(card).join("") || "<p>暂无</p>"
  }</div><h2 class="sec">我的收藏</h2><div class="grid">${
    ts.filter((t) => (u.favs || []).includes(t.id)).map(card).join("") || "<p>暂无</p>"
  }</div><h2 class="sec">订单记录</h2><div class="table-wrap"><table><tr><th>订单号</th><th>商品</th><th>金额</th><th>状态</th><th>时间</th></tr>${
    (u.orders || []).map(orderRow).join("") || '<tr><td colspan="5">暂无</td></tr>'
  }</table></div>`;
  if (orderId) {
    const o = (u.orders || []).find((x) => x.id === orderId);
    const notice = $("#order-status");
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
  $("#app").innerHTML = `<div class="box" style="max-width:480px;margin:60px auto;text-align:center"><h2>后台管理</h2><p style="color:#888">${esc(
    msg,
  )}</p><a class="btn" href="#/login">用管理员邮箱登录</a></div>`;
}
async function admin() {
  const seq = ++state.routeSeq;
  if (!state.user) return adminNotice("请先使用管理员邮箱登录");
  if (!state.user.isAdmin) return adminNotice(`当前账号（${state.user.email}）无管理员权限`);
  $("#app").innerHTML = `<p class="loading">加载中…</p>`;
  try {
    const [tplRes, catRes, ordRes, catalog] = await Promise.all([
      api("/api/admin/templates"),
      api("/api/admin/categories"),
      api("/api/admin/orders"),
      api("/api/catalog"),
    ]);
    if (seq !== state.routeSeq) return;
    state.catalog = catalog;
    state.admin = { templates: tplRes.templates, categories: catRes.categories, orders: ordRes.orders, editingTpl: null, editingCat: null };
    renderAdmin();
  } catch (e) {
    if (seq !== state.routeSeq) return;
    if (e.status === 401) return (location.hash = "#/login");
    $("#app").innerHTML = `<div class="box" style="max-width:480px;margin:60px auto;text-align:center"><p>${esc(e.message)}</p></div>`;
  }
}
function renderAdmin() {
  const { templates, categories, orders } = state.admin;
  const catOpts = categories.map((c) => `<option value="${esc(c.id)}">${esc(c.name)}</option>`).join("");
  const orderRows = orders
    .map(
      (o) =>
        `<tr><td>${esc(o.id)}</td><td>${esc(o.email)}</td><td>${esc(o.name)}</td><td>¥${esc(o.price)}</td><td>${
          o.status === "paid" ? "已支付" : o.status === "closed" ? "已关闭" : "待支付"
        }</td><td>${esc(o.time)}</td></tr>`,
    )
    .join("");
  $("#app").innerHTML = `<h2 class="sec">后台管理</h2><p style="color:#888">管理员：${esc(
    state.user.email,
  )} · 分类 ${categories.length} 个 · 模板 ${templates.length} 个 · 订单 ${orders.length} 笔</p>
<h3>模板管理</h3>
<form class="box admin-form" onsubmit="return saveTpl(event)">
  <h3 id="tpl-form-title" style="margin-top:0">新增模板</h3>
  <input type="hidden" id="tid" value="">
  <input id="t-title" required placeholder="标题" maxlength="100">
  <div class="row"><select id="t-cat">${catOpts}</select><input id="t-tool" placeholder="适用工具，如：即梦 / Midjourney" maxlength="40"></div>
  <div class="row"><input id="t-points" type="number" min="10" max="50" value="20" required placeholder="积分价格 10-50"><input id="t-cover" placeholder="封面图 URL 或站内相对路径（可留空）" maxlength="500"></div>
  <textarea id="t-zh" required rows="4" placeholder="中文提示词"></textarea>
  <textarea id="t-en" rows="4" placeholder="英文提示词"></textarea>
  <div class="row"><input id="t-params" placeholder="参数" maxlength="5000"><input id="t-tips" placeholder="技巧" maxlength="5000"></div>
  <button class="btn">保存模板</button> <button type="button" class="btn ghost" onclick="resetTplForm()">清空</button>
</form>
<div class="table-wrap"><table><tr><th>ID</th><th>标题</th><th>分类</th><th>积分</th><th>解锁</th><th>收藏</th><th>操作</th></tr>${templates
    .map(
      (t) =>
        `<tr><td>${t.id}</td><td>${esc(t.title)}</td><td>${esc(t.catName)}</td><td>${t.points}</td><td>${t.unlocks}</td><td>${t.favs}</td><td class="admin-actions"><button class="btn ghost sm" onclick="editTpl(${t.id})">编辑</button><button class="btn ghost sm" onclick="delTpl(${t.id})">删除</button></td></tr>`,
    )
    .join("")}</table></div>
<h3>分类管理</h3>
<form class="box admin-form" onsubmit="return saveCat(event)">
  <h3 id="cat-form-title" style="margin-top:0">新增分类</h3>
  <div class="row"><input id="c-id" placeholder="分类标识（小写字母/数字/-）" maxlength="32"><input id="c-name" required placeholder="分类名称" maxlength="30"></div>
  <div class="row"><input id="c-icon" placeholder="图标（emoji）" maxlength="16"><input id="c-color" placeholder="颜色，如 #f59e0b" maxlength="16"><input id="c-sort" type="number" min="0" max="9999" placeholder="排序（可留空）"></div>
  <button class="btn">保存分类</button> <button type="button" class="btn ghost" onclick="resetCatForm()">清空</button>
</form>
<div class="table-wrap"><table><tr><th>标识</th><th>名称</th><th>图标</th><th>颜色</th><th>排序</th><th>模板数</th><th>操作</th></tr>${categories
    .map(
      (c) =>
        `<tr><td>${esc(c.id)}</td><td>${esc(c.name)}</td><td>${esc(c.icon)}</td><td>${esc(c.color)}</td><td>${c.sortOrder}</td><td>${c.templateCount}</td><td class="admin-actions"><button class="btn ghost sm" onclick="editCat('${esc(
          c.id,
        )}')">编辑</button><button class="btn ghost sm" onclick="delCat('${esc(c.id)}')">删除</button></td></tr>`,
    )
    .join("")}</table></div>
<h3>订单查看</h3>
<div class="table-wrap"><table><tr><th>订单号</th><th>用户</th><th>商品</th><th>金额</th><th>状态</th><th>时间</th></tr>${
    orderRows || '<tr><td colspan="6">暂无订单</td></tr>'
  }</table></div>`;
}
function resetTplForm() {
  const f = { tid: "", title: "", tool: "", points: "20", cover: "", zh: "", en: "", params: "", tips: "" };
  $("#tid").value = f.tid;
  $("#t-title").value = f.title;
  $("#t-tool").value = f.tool;
  $("#t-points").value = f.points;
  $("#t-cover").value = f.cover;
  $("#t-zh").value = f.zh;
  $("#t-en").value = f.en;
  $("#t-params").value = f.params;
  $("#t-tips").value = f.tips;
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
  authbar();
  const h = location.hash.slice(2) || "";
  const [path, qs] = h.split("?");
  const q = new URLSearchParams(qs || "");
  const seg = path.split("/");
  if (seg[0] === "category") category(seg[1] || "all", q.get("q") || "", q.get("sort") || "hot");
  else if (seg[0] === "template") detail(seg[1]);
  else if (seg[0] === "pricing") {
    state.routeSeq++;
    $("#app").innerHTML = `<h2 class="sec">定价</h2><p>永久订阅 299 元解锁全站；或买积分包，单模板 10–50 积分解锁。</p>${pricingHtml()}`;
  } else if (seg[0] === "login") {
    state.routeSeq++;
    login();
  } else if (seg[0] === "me") me(q.get("order") || "");
  else if (seg[0] === "admin") admin();
  else {
    state.routeSeq++;
    home();
  }
  scrollTo(0, 0);
}

async function boot() {
  $("#app").innerHTML = `<p class="loading">加载中…</p>`;
  try {
    const [catalog, meRes] = await Promise.all([
      api("/api/catalog"),
      state.token ? api("/api/me").catch(() => null) : Promise.resolve(null),
    ]);
    state.catalog = catalog;
    if (meRes && meRes.user) state.user = meRes.user;
    state.ready = true;
  } catch (e) {
    $("#app").innerHTML = `<div class="box" style="max-width:480px;margin:60px auto;text-align:center"><h2>无法连接服务</h2><p style="color:#888">${esc(
      e.message,
    )}</p><button class="btn" onclick="boot()">重试</button></div>`;
    return;
  }
  route();
}

addEventListener("hashchange", route);
boot();
