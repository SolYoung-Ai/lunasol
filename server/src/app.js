import { PLANS, findPlan, publicPlans, TEMPLATE_POINTS } from "./plans.js";
import {
  normalizeEmail,
  isValidEmail,
  sha256Hex,
  hmacSha256Hex,
  randomToken,
  safeEqual,
  readJson,
  isAdminEmail,
  formatTime,
  yuanToCents,
} from "./util.js";
import { sendVerificationEmail, mailConfigured } from "./aliyun.js";
import { verifyAlipayNotifySign, buildAlipayPayUrl, alipayConfigured } from "./alipay.js";
import { MAX_MEDIA_BYTES, sniffImageType, isValidMediaKey, buildMediaKey, buildAvatarKey } from "./media.js";
import { parseTags, normalizeTags, tagsToDb } from "./tags.js";
import { hashPassword, verifyPassword, validatePassword, DUMMY_PASSWORD_HASH } from "./password.js";
import {
  OpcpayError,
  opcpayKeys,
  opcpayCapabilitiesCached,
  opcpayProductCached,
  opcpayAccess,
  opcpayPurchase,
  opcpayConsume,
  opcpayConsumption,
  opcpayTransactionQuery,
  opcpayUserId,
  plansFromOpcpay,
  isConfirmedConsume,
} from "./opcpay.js";

const SESSION_TTL_MS = 30 * 24 * 3600 * 1000;
const CODE_TTL_MS = 10 * 60 * 1000;
const CODE_COOLDOWN_MS = 60 * 1000;
const EMAIL_DAILY_LIMIT = 10;
const IP_DAILY_LIMIT = 30;
const MAX_CODE_ATTEMPTS = 5;
const PASSWORD_WINDOW_MS = 15 * 60 * 1000;
const PASSWORD_EMAIL_FAIL_LIMIT = 8;
const PASSWORD_IP_FAIL_LIMIT = 20;
const ORDER_WINDOW_MS = 10 * 60 * 1000;
const ORDER_WINDOW_LIMIT = 10;

class HttpError extends Error {
  constructor(status, message, details = null) {
    super(message);
    this.status = status;
    this.details = details && typeof details === "object" ? details : null;
  }
}

function allowedOrigin(request, env) {
  const origin = request.headers.get("Origin") || "";
  if (!origin) return "";
  const list = String(env.SITE_ORIGINS || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  if (list.includes(origin)) return origin;
  // 仅本地联调（API 本身运行在 localhost）时放行任意本地端口；生产域名下不放行 localhost 来源
  const host = new URL(request.url).hostname;
  if (host === "localhost" || host === "127.0.0.1") {
    try {
      const u = new URL(origin);
      if (u.protocol === "http:" && (u.hostname === "localhost" || u.hostname === "127.0.0.1")) return origin;
    } catch {
      /* 非法 Origin */
    }
  }
  return "";
}

export async function handleRequest(request, env) {
  const cors = {
    Vary: "Origin, Access-Control-Request-Method, Access-Control-Request-Headers",
    "Access-Control-Allow-Headers": "Authorization, Content-Type",
    "Access-Control-Allow-Methods": "GET, POST, PUT, PATCH, DELETE, OPTIONS",
    "Access-Control-Max-Age": "600",
  };
  const origin = allowedOrigin(request, env);
  if (origin) cors["Access-Control-Allow-Origin"] = origin;

  const json = (data, status = 200) =>
    new Response(JSON.stringify(data), {
      status,
      headers: {
        ...cors,
        "Content-Type": "application/json; charset=utf-8",
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  const text = (body, status = 200) =>
    new Response(body, {
      status,
      headers: {
        ...cors,
        "Content-Type": "text/plain; charset=utf-8",
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });

  // 预检不缓存：避免浏览器或中间代理缓存旧 Allow-Methods（曾导致 PATCH 预检用旧响应被拦）
  if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: { ...cors, "Cache-Control": "no-store" } });

  const url = new URL(request.url);
  const path = url.pathname.replace(/\/+$/, "") || "/";
  const method = request.method;
  const parts = path.split("/").filter(Boolean);

  // 写操作若携带 Origin 必须来自已允许的前端来源，降低跨站诱导发信/操作风险
  if (method !== "GET" && method !== "HEAD" && request.headers.get("Origin") && !origin) {
    return json({ error: "请求来源不被允许" }, 403);
  }

  try {
    if (parts[0] !== "api") throw new HttpError(404, "接口不存在");

    // ---- 公开接口 ----
    if (path === "/api/health" && method === "GET") return json({ ok: true });
    if (path === "/api/catalog" && method === "GET") return json(await getCatalog(env));

    // ---- 图片（模板封面，公开只读）----
    if (parts[1] === "media" && parts.length >= 4 && (method === "GET" || method === "HEAD")) {
      return await handleGetMedia(request, env, parts.slice(2).join("/"), cors, method === "HEAD");
    }

    if (path === "/api/auth/email-code" && method === "POST") return json(await handleSendCode(request, env, "login"));
    if (path === "/api/auth/verify" && method === "POST") return json(await handleVerify(request, env));
    if (path === "/api/auth/register" && method === "POST") return json(await handleRegister(request, env));
    if (path === "/api/auth/login" && method === "POST") return json(await handlePasswordLogin(request, env));
    if (path === "/api/auth/password/code" && method === "POST") return json(await handleSendCode(request, env, "password"));
    if (path === "/api/auth/password/reset" && method === "POST") return json(await handleResetPassword(request, env));
    if (path === "/api/auth/logout" && method === "POST") return json(await handleLogout(request, env));

    if (path === "/api/me" && method === "GET") {
      const { user } = await requireAuth(request, env);
      // 默认只读本地数据 + 一人付权益，保持快速；个人中心传 ?orders=refresh 时才顺带刷新待支付订单（会调用一人付交易查询）
      const refreshOrders = url.searchParams.get("orders") === "refresh";
      return json({ user: await loadMe(env, user.id, { refreshOrders }) });
    }
    if (path === "/api/me/profile" && method === "PUT") return json(await updateProfile(request, env));
    if (path === "/api/me/avatar" && method === "POST") return json(await uploadAvatar(request, env), 201);

    // ---- 替换器：我的产品（登录后云端保存，换设备可见）----
    if (path === "/api/products" && method === "GET") return json(await handleGetProducts(request, env));
    if (path === "/api/products" && method === "PUT") return json(await handlePutProducts(request, env));
    if (path === "/api/replacer/ai/quota" && method === "GET") return json(await replacerAiQuota(request, env));
    if (path === "/api/replacer/ai" && method === "POST") return json(await handleReplacerAi(request, env));
    if (path === "/api/replacer/product-ai" && method === "POST") return json(await handleProductAi(request, env));
    if (path === "/api/replacer/history" && method === "GET") return json(await handleGetHistory(request, env));
    if (path === "/api/replacer/history" && method === "POST") return json(await handlePostHistory(request, env), 201);
    if (path.startsWith("/api/replacer/history/") && method === "DELETE") return json(await handleDeleteHistory(request, env, decodeURIComponent(path.slice("/api/replacer/history/".length))));

    // ---- 投稿：设计师提交模板、审核通过发积分 ----
    if (path === "/api/creator/upload" && method === "POST") return json(await creatorUploadMedia(request, env), 201);
    if (path === "/api/creator/submissions" && method === "GET") return json(await creatorListSubmissions(request, env));
    if (path === "/api/creator/submissions" && method === "POST") return json(await creatorCreateSubmission(request, env), 201);

    // ---- 共创计划（Advocate Program）：邀请返佣 ----
    if (parts[1] === "advocate" && parts.length === 2 && method === "GET") return json(await advocateDashboard(request, env));
    if (parts[1] === "advocate" && parts.length === 2 && (method === "PATCH" || method === "POST")) return json(await advocateUpdate(request, env));
    if (path === "/api/advocate/join" && method === "POST") return json(await advocateJoin(request, env), 201);
    if (path === "/api/advocate/upload" && method === "POST") return json(await creatorUploadMedia(request, env), 201);
    if (path === "/api/advocate/code" && method === "GET") return json(await advocateCheckCode(env, url));

    // ---- 兑换码（定价页兑换积分 / 永久会员） ----
    if (path === "/api/redeem" && method === "POST") return json(await redeemCode(request, env));

    // ---- 模板 ----
    if (parts[1] === "templates" && parts.length === 3 && method === "GET") {
      return json(await getTemplate(request, env, parts[2]));
    }
    if (parts[1] === "templates" && parts.length === 4 && parts[3] === "unlock" && method === "POST") {
      return json(await unlockTemplate(request, env, parts[2]));
    }
    if (parts[1] === "templates" && parts.length === 4 && parts[3] === "favorite" && method === "POST") {
      return json(await toggleFavorite(request, env, parts[2]));
    }

    // ---- 订单与支付 ----
    if (path === "/api/orders" && method === "POST") return json(await createOrder(request, env));
    if (parts[1] === "orders" && parts.length === 3 && method === "GET") {
      return json(await getOrder(request, env, parts[2]));
    }
    if (path === "/api/pay/alipay/notify" && method === "POST") return handleAlipayNotify(request, env, text);
    if (path === "/api/pay/alipay/return" && method === "GET") {
      return new Response(null, { status: 302, headers: { ...cors, Location: alipayReturnUrl(url, env), "Cache-Control": "no-store" } });
    }

    // ---- 后台管理 ----
    if (path === "/api/admin/templates" && method === "GET") {
      await requireAdmin(request, env);
      return json({ templates: await adminListTemplates(env) });
    }
    if (path === "/api/admin/templates" && method === "POST") {
      await requireAdmin(request, env);
      return json({ template: await adminCreateTemplate(request, env) });
    }
    if (parts[1] === "admin" && parts[2] === "templates" && parts.length === 4 && method === "PUT") {
      await requireAdmin(request, env);
      return json({ template: await adminUpdateTemplate(request, env, parts[3]) });
    }
    if (parts[1] === "admin" && parts[2] === "templates" && parts.length === 4 && method === "DELETE") {
      await requireAdmin(request, env);
      return json(await adminDeleteTemplate(env, parts[3]));
    }
    if (path === "/api/admin/categories" && method === "GET") {
      await requireAdmin(request, env);
      return json({ categories: await adminListCategories(env) });
    }
    if (path === "/api/admin/categories" && method === "POST") {
      await requireAdmin(request, env);
      return json({ category: await adminCreateCategory(request, env) });
    }
    if (parts[1] === "admin" && parts[2] === "categories" && parts.length === 4 && method === "PUT") {
      await requireAdmin(request, env);
      return json({ category: await adminUpdateCategory(request, env, parts[3]) });
    }
    if (parts[1] === "admin" && parts[2] === "categories" && parts.length === 4 && method === "DELETE") {
      await requireAdmin(request, env);
      return json(await adminDeleteCategory(env, parts[3]));
    }
    if (path === "/api/admin/platforms" && method === "GET") {
      await requireAdmin(request, env);
      return json({ platforms: await adminListPlatforms(env) });
    }
    if (path === "/api/admin/platforms" && method === "POST") {
      await requireAdmin(request, env);
      return json({ platform: await adminCreatePlatform(request, env) }, 201);
    }
    if (parts[1] === "admin" && parts[2] === "platforms" && parts.length === 4 && method === "PUT") {
      await requireAdmin(request, env);
      return json({ platform: await adminUpdatePlatform(request, env, parts[3]) });
    }
    if (parts[1] === "admin" && parts[2] === "platforms" && parts.length === 4 && method === "DELETE") {
      await requireAdmin(request, env);
      return json(await adminDeletePlatform(env, parts[3]));
    }
    if (path === "/api/admin/orders" && method === "GET") {
      await requireAdmin(request, env);
      return json({ orders: await adminListOrders(env, url) });
    }
    if (path === "/api/admin/users" && method === "GET") {
      await requireAdmin(request, env);
      return json(await adminListUsers(env, url));
    }
    if (path === "/api/admin/media" && method === "POST") {
      await requireAdmin(request, env);
      return json(await adminUploadMedia(request, env), 201);
    }
    if (path === "/api/admin/submissions" && method === "GET") {
      await requireAdmin(request, env);
      return json(await adminListSubmissions(env, url));
    }
    if (parts[1] === "admin" && parts[2] === "submissions" && parts.length === 4 && method === "POST" && parts[3] === "review") {
      await requireAdmin(request, env);
      return json(await adminReviewSubmission(request, env));
    }
    // ---- 后台：共创计划管理 ----
    if (path === "/api/admin/advocates" && method === "GET") {
      await requireAdmin(request, env);
      return json(await adminListAdvocates(env));
    }
    if (parts[1] === "admin" && parts[2] === "advocates" && parts.length === 4 && (method === "PATCH" || method === "POST")) {
      await requireAdmin(request, env);
      return json(await adminUpdateAdvocate(request, env, parts[3]));
    }
    if (path === "/api/admin/advocate/settlements" && method === "GET") {
      await requireAdmin(request, env);
      return json(await adminAdvocateSettlements(env, url));
    }
    if (path === "/api/admin/advocate/settlements" && method === "POST") {
      await requireAdmin(request, env);
      return json(await adminCreateAdvocateSettlements(request, env));
    }
    if (parts[1] === "admin" && parts[2] === "advocate" && parts[3] === "settlements" && parts.length === 6 && method === "POST") {
      await requireAdmin(request, env);
      return json(await adminAdvocateSettlementAction(request, env, parts[4], parts[5]));
    }
    if (path === "/api/admin/advocate/commissions" && method === "GET") {
      await requireAdmin(request, env);
      return json(await adminListAdvocateCommissions(env));
    }
    // ---- 后台：兑换码管理 ----
    if (path === "/api/admin/redeem-codes" && method === "GET") {
      await requireAdmin(request, env);
      return json(await adminListRedeemCodes(env));
    }
    if (path === "/api/admin/redeem-codes" && method === "POST") {
      const admin = await requireAdmin(request, env);
      return json(await adminCreateRedeemCodes(request, env, admin && admin.user ? admin.user.email : ""), 201);
    }
    if (parts[1] === "admin" && parts[2] === "redeem-codes" && parts.length === 4 && (method === "PATCH" || method === "POST")) {
      await requireAdmin(request, env);
      return json(await adminUpdateRedeemCode(request, env, parts[3]));
    }

    throw new HttpError(404, "接口不存在");
  } catch (e) {
    if (e instanceof HttpError) {
      const extra = { ...(e.details || {}), ...(e.debug ? { debug: e.debug } : {}), error: e.message };
      return json(extra, e.status);
    }
    console.error("[lunasol] unhandled error", (e && e.stack) || e);
    return json({ error: "服务器繁忙，请稍后重试" }, 500);
  }
}

/* ---------------- 目录 / 模板 ---------------- */

// 解锁/收藏数一律以明细表实时统计为准，避免模板表上的冗余计数（历史占位数据）与真实记录不一致
const TPL_COUNT_COLUMNS = `(SELECT COUNT(*) FROM unlocks u WHERE u.template_id = t.id) AS unlock_count,
       (SELECT COUNT(*) FROM favorites f WHERE f.template_id = t.id) AS fav_count,
       (SELECT COUNT(*) FROM template_items i WHERE i.template_id = t.id) AS item_count`;

// 提示词条目视图：locked 时只下发图片与标题（不泄露提示词）
function templateItemView(r, full = true) {
  const base = { id: r.id || 0, title: r.title || "", image: r.image || "" };
  if (!full) return base;
  return {
    ...base,
    promptZh: r.prompt_zh || "",
    promptEn: r.prompt_en || "",
    params: r.params || "",
    tips: r.tips || "",
  };
}

// 兼容旧模板（没有 template_items 明细行时，把原单条提示词 + 封面视为 1 个条目）
function legacyItemFromTemplate(t) {
  return {
    id: 0,
    title: "",
    image: t.cover || "",
    promptZh: t.prompt_zh || "",
    promptEn: t.prompt_en || "",
    params: t.params || "",
    tips: t.tips || "",
  };
}

async function getCatalog(env) {
  const [cats, tpls, itemImgs, plats] = await Promise.all([
    env.DB.prepare("SELECT id, name, icon, color FROM categories ORDER BY sort_order ASC, id ASC").all(),
    env.DB.prepare(
      `SELECT t.id, t.cat, c.name AS catName, t.title, t.tool, t.ratio, t.tags, t.points, t.cover, t.cover_motion AS coverMotion, t.effect, t.icon, t.color, t.created,
         ${TPL_COUNT_COLUMNS}
       FROM templates t LEFT JOIN categories c ON c.id = t.cat
       ORDER BY unlock_count DESC, t.id DESC`,
    ).all(),
    env.DB.prepare(
      "SELECT template_id, image FROM template_items WHERE image IS NOT NULL AND image != '' ORDER BY template_id ASC, sort_order ASC, id ASC",
    ).all(),
    env.DB.prepare(
      "SELECT id, name, icon, color, ratio, size, language, requirements FROM platform_presets WHERE enabled = 1 ORDER BY sort_order ASC, id ASC",
    ).all(),
  ]);
  // 未设置封面时，前台用前 4 张条目图片自动拼成 2×2 封面
  const previewByTpl = new Map();
  for (const r of itemImgs.results || []) {
    const list = previewByTpl.get(r.template_id) || [];
    if (list.length < 4 && !list.includes(r.image)) list.push(r.image);
    previewByTpl.set(r.template_id, list);
  }
  return {
    categories: cats.results || [],
    templates: (tpls.results || []).map(({ unlock_count, fav_count, item_count, ...t }) => ({
      ...t,
      tags: parseTags(t.tags),
      points: Number(t.points) || 0,
      itemCount: item_count || 0,
      previewImages: previewByTpl.get(t.id) || [],
      unlocks: unlock_count || 0,
      favs: fav_count || 0,
      catName: t.catName || "",
    })),
    plans: await getPublicPlans(env),
    platforms: (plats.results || []).map((r) => platformPresetView(r, false)),
  };
}

// 定价方案：一人付配置并启用时以 /product 返回的真实档位为准；未配置时回退站内静态方案（旧支付宝通道）
async function getPublicPlans(env) {
  if (!opcpayKeys(env).any) return publicPlans();
  try {
    const keys = opcpayKeys(env);
    const [pointsProduct, foreverProduct] = await Promise.all([
      keys.points ? opcpayProductCached(env, "points").catch(() => null) : Promise.resolve(null),
      keys.forever ? opcpayProductCached(env, "forever").catch(() => null) : Promise.resolve(null),
    ]);
    const plans = plansFromOpcpay(pointsProduct, foreverProduct);
    if (plans.length) return plans;
  } catch (e) {
    console.error("[lunasol] opcpay product load failed", (e && e.code) || (e && e.message) || e);
  }
  return publicPlans();
}

// 单次下单只接受当前在售方案里的 planId，价格/积分/SKU 均以服务端结果为准
async function resolveSellPlan(env, planId) {
  const id = String(planId || "");
  if (!id) return null;
  const plans = await getPublicPlans(env);
  const hit = plans.find((p) => p.id === id);
  if (hit) return { ...hit, provider: hit.provider === "opcpay" ? "opcpay" : "alipay" };
  return null;
}

async function getTemplate(request, env, idParam) {
  const id = Number(idParam);
  if (!Number.isInteger(id) || id <= 0) throw new HttpError(404, "模板不存在");
  const t = await env.DB.prepare(
    `SELECT t.id, t.cat, t.title, t.tool, t.ratio, t.tags, t.points, t.cover, t.cover_motion AS coverMotion, t.effect, t.icon, t.color,
       t.prompt_zh, t.prompt_en, t.params, t.tips, t.created,
       c.name AS catName, c.icon AS catIcon, c.color AS catColor,
       ${TPL_COUNT_COLUMNS}
     FROM templates t LEFT JOIN categories c ON c.id = t.cat WHERE t.id = ?`,
  )
    .bind(id)
    .first();
  if (!t) throw new HttpError(404, "模板不存在");

  const itemRows = await env.DB.prepare(
    "SELECT id, title, image, prompt_zh, prompt_en, params, tips FROM template_items WHERE template_id = ? ORDER BY sort_order ASC, id ASC",
  )
    .bind(id)
    .all();
  let items = (itemRows.results || []).map((r) => templateItemView(r, true));
  if (!items.length && (t.prompt_zh || t.cover)) items = [legacyItemFromTemplate(t)];

  const auth = await authenticate(request, env);
  let unlocked = false;
  let favorited = false;
  if (auth) {
    if (auth.user.forever || isAdminEmail(env, auth.user.email)) {
      unlocked = true;
    } else {
      const row = await env.DB.prepare("SELECT 1 AS x FROM unlocks WHERE user_id = ? AND template_id = ?")
        .bind(auth.user.id, id)
        .first();
      unlocked = !!row;
    }
    const fav = await env.DB.prepare("SELECT 1 AS x FROM favorites WHERE user_id = ? AND template_id = ?")
      .bind(auth.user.id, id)
      .first();
    favorited = !!fav;
  }

  const base = {
    id: t.id,
    cat: t.cat,
    catName: t.catName || "",
    icon: t.icon || t.catIcon || "",
    color: t.color || t.catColor || "#111827",
    title: t.title,
    tool: t.tool,
    ratio: t.ratio || "",
    coverMotion: t.coverMotion || "",
    effect: t.effect || "[]",
    tags: parseTags(t.tags),
    points: Number(t.points) || 0,
    cover: t.cover,
    itemCount: items.length,
    // 未解锁也能滑动预览整组图片（不含提示词）；解锁后每个条目带上中英文提示词等完整内容
    items: unlocked ? items : items.map((x) => templateItemView(x, false)),
    unlocks: t.unlock_count || 0,
    favs: t.fav_count || 0,
    created: t.created,
    locked: !unlocked,
    favorited,
  };
  return base;
}

async function unlockTemplate(request, env, idParam) {
  const { user } = await requireAuth(request, env);
  const id = Number(idParam);
  if (!Number.isInteger(id) || id <= 0) throw new HttpError(404, "模板不存在");
  const t = await env.DB.prepare("SELECT id, title, points FROM templates WHERE id = ?").bind(id).first();
  if (!t) throw new HttpError(404, "模板不存在");
  const price = Number(t.points);
  if (!Number.isInteger(price) || price < 1) throw new HttpError(400, "该模板尚未设置积分价格，请联系客服");

  // 永久会员与管理员都不消耗积分（与详情接口的解锁判断保持一致）
  if (user.forever || isAdminEmail(env, user.email)) return { ok: true, already: true, user: await loadMe(env, user.id) };
  const owned = await env.DB.prepare("SELECT 1 AS x FROM unlocks WHERE user_id = ? AND template_id = ?")
    .bind(user.id, id)
    .first();
  if (owned) return { ok: true, already: true, user: await loadMe(env, user.id) };

  const fresh = await env.DB.prepare("SELECT points, forever FROM users WHERE id = ?").bind(user.id).first();
  if (!fresh) throw new HttpError(401, "请先登录");
  if (fresh.forever) return { ok: true, already: true, user: await loadMe(env, user.id) };

  // 站内积分（投稿奖励 / 历史积分）足够时走原有扣减路径，保持不变
  if (fresh.points >= price) {
    const now = Date.now();
    const results = await env.DB.batch([
      env.DB.prepare(
        `UPDATE users SET points = points - ?, updated_at = ?
         WHERE id = ? AND forever = 0 AND points >= ?
           AND NOT EXISTS (SELECT 1 FROM unlocks WHERE user_id = ? AND template_id = ?)`,
      ).bind(price, now, user.id, price, user.id, id),
      env.DB.prepare(
        "INSERT OR IGNORE INTO unlocks (user_id, template_id, created_at) SELECT ?, ?, ? WHERE changes() > 0",
      ).bind(user.id, id, now),
    ]);
    const changed = results[0] && results[0].meta ? results[0].meta.changes : 0;
    if (changed) return { ok: true, user: await loadMe(env, user.id) };
    const after = await env.DB.prepare("SELECT points, forever FROM users WHERE id = ?").bind(user.id).first();
    const again = await env.DB.prepare("SELECT 1 AS x FROM unlocks WHERE user_id = ? AND template_id = ?")
      .bind(user.id, id)
      .first();
    if (again || (after && after.forever)) return { ok: true, already: true, user: await loadMe(env, user.id) };
    // 并发导致站内积分不足：转用一人付积分核销
    return unlockWithOpcpay(env, user.id, t, price, Number(after && after.points) || 0);
  }
  // 站内积分不足：站内积分先抵扣一部分，剩余通过一人付积分核销（余额不足时返回 402 引导购买）
  return unlockWithOpcpay(env, user.id, t, price, Number(fresh.points) || 0);
}

function unlockInsufficient(price, localPoints, extra = {}) {
  const local = Math.max(0, Number(localPoints) || 0);
  const remaining = extra && extra.remaining != null && Number.isFinite(Number(extra.remaining)) ? Math.max(0, Number(extra.remaining)) : 0;
  const have = local + remaining;
  const shortfall = Math.max(0, price - have);
  return new HttpError(
    402,
    `积分不足：解锁需要 ${price} 积分，当前可用 ${have} 积分${shortfall > 0 ? `，还差 ${shortfall} 积分` : ""}`,
    { code: "INSUFFICIENT_POINTS", need: price, have, shortfall, pointsLocal: local, pointsOpcpay: remaining, channel: "points" },
  );
}

async function markConsumeFailed(env, rowId) {
  await env.DB.prepare("UPDATE opcpay_consumptions SET status = 'failed', delivery_status = 'failed', updated_at = ? WHERE id = ?")
    .bind(Date.now(), rowId)
    .run();
}

async function markConsumeUnknown(env, rowId) {
  await env.DB.prepare(
    "UPDATE opcpay_consumptions SET status = 'unknown', updated_at = ? WHERE id = ? AND status NOT IN ('succeeded')",
  )
    .bind(Date.now(), rowId)
    .run();
}

// 核销已确认：把「核销回执」与「解锁交付 + 站内积分抵扣」放在同一批 D1 语句里提交（幂等，可安全重试）
async function completeOpcpayUnlock(env, row, res) {
  const now = Date.now();
  const remaining = res && Number.isFinite(Number(res.remaining)) ? Number(res.remaining) : null;
  const orderId = String((res && res.consume_order_id) || row.consume_order_id || "").slice(0, 64);
  const localPart = Math.max(0, Number(row.local_points) || 0);
  await env.DB.batch([
    env.DB.prepare(
      "UPDATE opcpay_consumptions SET status = 'succeeded', confirmed = 1, consume_order_id = ?, remaining_after = COALESCE(?, remaining_after), updated_at = ? WHERE id = ?",
    ).bind(orderId, remaining, now, row.id),
    env.DB.prepare(
      "INSERT OR IGNORE INTO unlocks (user_id, template_id, created_at) SELECT ?, ?, ? WHERE EXISTS (SELECT 1 FROM opcpay_consumptions WHERE id = ? AND status = 'succeeded' AND confirmed = 1)",
    ).bind(row.user_id, row.template_id, now, row.id),
    // 仅在尚未交付（delivery_status='pending'）时扣减站内积分部分，并发/重复补交付不会二次扣减
    env.DB.prepare(
      "UPDATE users SET points = CASE WHEN points >= ? THEN points - ? ELSE 0 END, updated_at = ? WHERE id = ? AND EXISTS (SELECT 1 FROM opcpay_consumptions WHERE id = ? AND status = 'succeeded' AND confirmed = 1 AND delivery_status = 'pending')",
    ).bind(localPart, localPart, now, row.user_id, row.id),
    env.DB.prepare(
      "UPDATE opcpay_consumptions SET delivery_status = 'delivered', updated_at = ? WHERE id = ? AND status = 'succeeded' AND EXISTS (SELECT 1 FROM unlocks WHERE user_id = ? AND template_id = ?)",
    ).bind(now, row.id, row.user_id, row.template_id),
  ]);
}

async function handleOpcpayConsumeResult(env, userId, t, price, localPoints, row, res) {
  // 只在 SUCCEEDED + confirmed=true + 请求号/数量/单位一致时确认核销并交付
  if (isConfirmedConsume(res, row)) {
    await completeOpcpayUnlock(env, row, res);
    return { ok: true, user: await loadMe(env, userId) };
  }
  // 一人付契约：FAILED 即明确未扣减（confirmed 只表示「已确认扣减成功」，失败时为 false）；
  // PROCESSING / UNKNOWN 才是待确认，需要保留原编号继续查询/恢复
  if (res && res.status === "FAILED") {
    await markConsumeFailed(env, row.id);
    const text = `${res.message || ""} ${res.reason_code || ""}`;
    if (/余额|不足|额度|quota|insufficient/i.test(text)) throw unlockInsufficient(price, localPoints, {});
    throw new HttpError(502, res.message || "解锁扣减失败，请稍后重试");
  }
  // PROCESSING / UNKNOWN / 回执字段不一致：不交付，保留原编号待后续恢复
  await markConsumeUnknown(env, row.id);
  throw new HttpError(409, "扣减结果确认中，请稍后重试", { code: "CONSUME_PENDING" });
}

// 已有核销意图的恢复：先用原编号查询，再用同编号 + 原参数恢复 consume；不换号重新扣
async function recoverOpcpayUnlock(env, userId, t, price, localPoints, prev, key) {
  const opUser = opcpayUserId(userId);
  if (prev.status === "succeeded") {
    await completeOpcpayUnlock(env, prev, null);
    return { ok: true, user: await loadMe(env, userId) };
  }
  let cons = null;
  try {
    cons = await opcpayConsumption(env, key, opUser, prev.idempotency_key);
  } catch {
    cons = null;
  }
  if (cons && isConfirmedConsume(cons, prev)) {
    return handleOpcpayConsumeResult(env, userId, t, price, localPoints, prev, cons);
  }
  if (cons && cons.status === "FAILED") {
    await markConsumeFailed(env, prev.id);
    return null; // 明确失败才允许用户开启新一次核销
  }
  try {
    const retry = await opcpayConsume(env, key, {
      user_id: opUser,
      idempotency_key: prev.idempotency_key,
      amount: prev.amount,
      reason: prev.reason,
    });
    return handleOpcpayConsumeResult(env, userId, t, price, localPoints, prev, retry);
  } catch (e) {
    if (e instanceof OpcpayError && e.status >= 400 && e.status < 500 && e.status !== 429) {
      await markConsumeFailed(env, prev.id);
      return null;
    }
    await markConsumeUnknown(env, prev.id);
    throw new HttpError(409, "扣减结果确认中，请稍后重试", { code: "CONSUME_PENDING" });
  }
}

async function unlockWithOpcpay(env, userId, t, price, localPoints) {
  const keys = opcpayKeys(env);
  if (!keys.points) throw unlockInsufficient(price, localPoints, {});
  const opUser = opcpayUserId(userId);
  const now = Date.now();
  const prev = await env.DB.prepare(
    "SELECT * FROM opcpay_consumptions WHERE user_id = ? AND action = 'unlock' AND template_id = ? ORDER BY id DESC LIMIT 1",
  )
    .bind(userId, t.id)
    .first();
  if (prev && (prev.status === "succeeded" || prev.status === "pending" || prev.status === "unknown")) {
    const resumed = await recoverOpcpayUnlock(env, userId, t, price, localPoints, prev, keys.points);
    if (resumed) return resumed;
    // 上一次核销已明确失败：允许新开一次；若仍有并发进行中的记录，下面的唯一索引会拦住
  }
  // 站内积分先抵一部分，剩余从支付宝管理的积分扣
  const localPart = Math.max(0, Math.min(Number(localPoints) || 0, price));
  const ocAmount = price - localPart;
  if (ocAmount <= 0) throw new HttpError(409, "解锁失败，请重试");
  let access = null;
  try {
    access = await opcpayAccess(env, keys.points, opUser, ocAmount);
  } catch (e) {
    throw new HttpError(503, "支付服务暂时不可用，请稍后重试", { code: "OPCPAY_UNAVAILABLE" });
  }
  if (!(access && access.access_granted === true && access.requires_consumption !== false)) {
    throw unlockInsufficient(price, localPoints, { remaining: access && access.remaining });
  }
  const idem =
    "lsu-" + userId + "-t" + t.id + "-" + now.toString(36) + "-" + randomToken(3).replace(/[^A-Za-z0-9]/g, "").slice(0, 4);
  const reason = ("解锁模板：" + String(t.title || t.id)).slice(0, 120);
  let row = null;
  try {
    const ins = await env.DB.prepare(
      "INSERT INTO opcpay_consumptions (idempotency_key, user_id, action, template_id, amount, local_points, total_price, reason, status, quota_unit, created_at, updated_at) VALUES (?, ?, 'unlock', ?, ?, ?, ?, ?, 'pending', 'POINT', ?, ?)",
    )
      .bind(idem, userId, t.id, ocAmount, localPart, price, reason, now, now)
      .run();
    row = {
      id: ins && ins.meta ? ins.meta.last_row_id : 0,
      idempotency_key: idem,
      user_id: userId,
      action: "unlock",
      template_id: t.id,
      amount: ocAmount,
      local_points: localPart,
      total_price: price,
      reason,
      status: "pending",
      quota_unit: "POINT",
      delivery_status: "pending",
    };
    if (!row.id) {
      const got = await env.DB.prepare("SELECT * FROM opcpay_consumptions WHERE idempotency_key = ?").bind(idem).first();
      if (got) row = got;
    }
  } catch (e) {
    // 并发请求已创建进行中的核销意图：恢复那一条，绝不新开编号
    const active = await env.DB.prepare(
      "SELECT * FROM opcpay_consumptions WHERE user_id = ? AND action = 'unlock' AND template_id = ? AND status IN ('pending','unknown') ORDER BY id DESC LIMIT 1",
    )
      .bind(userId, t.id)
      .first();
    if (active) {
      const resumed = await recoverOpcpayUnlock(env, userId, t, price, localPoints, active, keys.points);
      if (resumed) return resumed;
    }
    throw new HttpError(409, "解锁处理中，请稍后重试", { code: "CONSUME_PENDING" });
  }
  if (!row || !row.id) throw new HttpError(500, "解锁失败，请稍后重试");
  let res;
  try {
    res = await opcpayConsume(env, keys.points, { user_id: opUser, idempotency_key: idem, amount: ocAmount, reason });
  } catch (e) {
    if (e instanceof OpcpayError && e.status >= 400 && e.status < 500 && e.status !== 429) {
      await markConsumeFailed(env, row.id);
      throw new HttpError(502, "解锁扣减失败，请稍后重试");
    }
    // 超时 / 网络 / 5xx / 429：保留原编号为待确认，重试时按原编号查询或恢复
    await markConsumeUnknown(env, row.id);
    throw new HttpError(409, "扣减结果确认中，请稍后重试", { code: "CONSUME_PENDING" });
  }
  return handleOpcpayConsumeResult(env, userId, t, price, localPoints, row, res);
}

async function toggleFavorite(request, env, idParam) {
  const { user } = await requireAuth(request, env);
  const id = Number(idParam);
  if (!Number.isInteger(id) || id <= 0) throw new HttpError(404, "模板不存在");
  const t = await env.DB.prepare("SELECT id FROM templates WHERE id = ?").bind(id).first();
  if (!t) throw new HttpError(404, "模板不存在");

  const existing = await env.DB.prepare("SELECT 1 AS x FROM favorites WHERE user_id = ? AND template_id = ?")
    .bind(user.id, id)
    .first();
  const now = Date.now();
  if (existing) {
    await env.DB.prepare("DELETE FROM favorites WHERE user_id = ? AND template_id = ?").bind(user.id, id).run();
  } else {
    await env.DB.prepare("INSERT OR IGNORE INTO favorites (user_id, template_id, created_at) VALUES (?, ?, ?)")
      .bind(user.id, id, now)
      .run();
  }
  const fresh = await env.DB.prepare("SELECT COUNT(*) AS c FROM favorites WHERE template_id = ?").bind(id).first();
  return { favorited: !existing, favs: fresh ? fresh.c || 0 : 0 };
}

/* ---------------- 认证 ---------------- */

async function authenticate(request, env) {
  const header = request.headers.get("Authorization") || "";
  const m = header.match(/^Bearer\s+([A-Za-z0-9_-]{20,200})$/);
  if (!m) return null;
  const tokenHash = await sha256Hex(m[1]);
  const row = await env.DB.prepare(
    `SELECT s.token_hash, s.expires_at, u.id, u.email, u.points, u.forever
     FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = ?`,
  )
    .bind(tokenHash)
    .first();
  if (!row) return null;
  if (row.expires_at < Date.now()) {
    await env.DB.prepare("DELETE FROM sessions WHERE token_hash = ?").bind(tokenHash).run();
    return null;
  }
  return { user: { id: row.id, email: row.email, points: row.points, forever: !!row.forever }, tokenHash };
}

async function requireAuth(request, env) {
  const auth = await authenticate(request, env);
  if (!auth) throw new HttpError(401, "请先登录");
  return auth;
}

async function requireAdmin(request, env) {
  const auth = await requireAuth(request, env);
  if (!isAdminEmail(env, auth.user.email)) throw new HttpError(403, "无管理员权限");
  return auth;
}

// 一人付权益：积分余额 = 站内积分 + 支付宝管理的积分；永久买断只在 access 返回 decision=ALLOW 且 access_granted=true 时同步为永久会员
async function attachOpcpayState(env, userId, user) {
  const keys = opcpayKeys(env);
  if (!keys.any) {
    user.opcpay = { enabled: false };
    return user;
  }
  const opUser = opcpayUserId(userId);
  const out = { enabled: true, points: null, forever: null };
  const jobs = [];
  if (keys.points) {
    jobs.push(
      opcpayAccess(env, keys.points, opUser, 1, { timeoutMs: 8000 })
        .then((a) => {
          const rem = a && Number.isFinite(Number(a.remaining)) ? Math.max(0, Number(a.remaining)) : 0;
          out.points = {
            remaining: rem,
            total: a && Number.isFinite(Number(a.total)) ? Number(a.total) : null,
            used: a && Number.isFinite(Number(a.used)) ? Number(a.used) : null,
            unit: (a && a.quota_unit) || "POINT",
            available: !!(a && a.access_granted),
            requiresConsumption: !!(a && a.requires_consumption),
          };
          user.points = Number(user.points || 0) + rem;
          user.opcpayPoints = rem;
        })
        .catch(() => {
          out.points = { unavailable: true };
        }),
    );
  }
  if (keys.forever && !user.forever) {
    jobs.push(
      opcpayAccess(env, keys.forever, opUser, undefined, { timeoutMs: 8000 })
        .then(async (a) => {
          const granted = !!(a && a.decision === "ALLOW" && a.access_granted === true);
          out.forever = {
            granted,
            decision: (a && a.decision) || "",
            purchaseUrl: (!granted && a && a.purchase_url) || "",
            purchaseQr: (!granted && a && a.purchase_qr_code) || "",
          };
          if (granted && !user.forever) {
            try {
              await env.DB.prepare("UPDATE users SET forever = 1, updated_at = ? WHERE id = ? AND forever = 0")
                .bind(Date.now(), userId)
                .run();
              user.forever = true;
            } catch {
              /* 同步失败不影响本次读取 */
            }
          }
        })
        .catch(() => {
          out.forever = { unavailable: true };
        }),
    );
  }
  await Promise.all(jobs);
  user.opcpay = out;
  return user;
}

async function loadMe(env, userId, opts = {}) {
  const u = await env.DB.prepare(
    "SELECT id, email, nickname, avatar, points, forever, password_hash FROM users WHERE id = ?",
  )
    .bind(userId)
    .first();
  if (!u) return null;
  const [unlocks, favs, orders, adv] = await Promise.all([
    env.DB.prepare("SELECT template_id FROM unlocks WHERE user_id = ? ORDER BY created_at DESC").bind(userId).all(),
    env.DB.prepare("SELECT template_id FROM favorites WHERE user_id = ? ORDER BY created_at DESC").bind(userId).all(),
    env.DB.prepare("SELECT * FROM orders WHERE user_id = ? ORDER BY created_at DESC LIMIT 100").bind(userId).all(),
    env.DB.prepare("SELECT code, level, status FROM advocate_profiles WHERE user_id = ?").bind(userId).first(),
  ]);
  let orderRows = orders.results || [];
  // 仅个人中心显式要求（?orders=refresh）时，顺带刷新最近一笔待支付的一人付订单（沿用 ≥15 秒节流），
  // 即使用户付完款就离开付款页，打开个人中心订单状态也会自动更新为已支付；启动时的 /api/me 不做此调用以保证首屏速度
  const pend = opts && opts.refreshOrders ? orderRows.find((o) => o.provider === "opcpay" && o.status === "pending") : null;
  if (pend && Date.now() - Number(pend.tx_fetched_at || 0) >= OPCPAY_TX_MIN_MS) {
    try {
      await refreshOpcpayOrder(env, pend);
      const again = await env.DB.prepare("SELECT * FROM orders WHERE user_id = ? ORDER BY created_at DESC LIMIT 100").bind(userId).all();
      orderRows = again.results || orderRows;
    } catch {
      /* 刷新失败不影响个人中心加载 */
    }
  }
  const me = {
    email: u.email,
    nickname: u.nickname || "",
    avatar: u.avatar || "",
    points: u.points,
    forever: !!u.forever,
    isAdmin: isAdminEmail(env, u.email),
    hasPassword: !!u.password_hash,
    unlocked: (unlocks.results || []).map((r) => r.template_id),
    favs: (favs.results || []).map((r) => r.template_id),
    orders: orderRows.map(orderView),
    // 共创计划身份（未加入为 null）：个人中心展示徽章与入口
    advocate: adv ? { code: adv.code, level: adv.level, levelName: advocateLevelOf(adv.level).name, status: adv.status } : null,
  };
  return attachOpcpayState(env, userId, me);
}

/* ---------------- 替换器：我的产品 ---------------- */

const MAX_PRODUCTS = 50;
const MAX_PRODUCT_FIELDS = 20;
const MAX_PRODUCT_FIELD_VAL = 500;
const MAX_PRODUCT_FIELDS_CHARS = 8000;

// 去掉控制字符并截断长度，避免把异常字符写进数据库或撑爆展示
function cleanProductText(raw, maxLen) {
  return String(raw == null ? "" : raw)
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
    .trim()
    .slice(0, maxLen);
}

function productView(row) {
  let fields = {};
  try {
    const parsed = JSON.parse(row.fields || "{}");
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) fields = parsed;
  } catch {
    fields = {};
  }
  return { id: row.id, name: row.name || "", fields, createdAt: row.created_at, updatedAt: row.updated_at };
}

// 校验并规范化前端上送的产品档案列表（纯函数，便于单测）
export function normalizeProducts(input) {
  if (!Array.isArray(input)) throw new HttpError(400, "产品列表格式不正确");
  if (input.length > MAX_PRODUCTS) throw new HttpError(400, `最多保存 ${MAX_PRODUCTS} 个产品`);
  const seen = new Set();
  const out = [];
  for (const raw of input) {
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) throw new HttpError(400, "产品信息格式不正确");
    const id = String(raw.id || "").trim();
    if (!/^[A-Za-z0-9_-]{8,40}$/.test(id)) throw new HttpError(400, "产品标识不正确");
    if (seen.has(id)) throw new HttpError(400, "存在重复的产品标识");
    seen.add(id);
    const name = cleanProductText(raw.name, 60);
    if (!name) throw new HttpError(400, "产品名称不能为空");
    const src = raw.fields && typeof raw.fields === "object" && !Array.isArray(raw.fields) ? raw.fields : {};
    const fields = {};
    let used = 0;
    let count = 0;
    for (const [k, v] of Object.entries(src)) {
      if (count >= MAX_PRODUCT_FIELDS) break;
      const key = cleanProductText(k, 24);
      const val = cleanProductText(v, MAX_PRODUCT_FIELD_VAL);
      if (!key || !val) continue;
      used += key.length + val.length;
      if (used > MAX_PRODUCT_FIELDS_CHARS) throw new HttpError(400, "产品信息内容过长");
      fields[key] = val;
      count++;
    }
    out.push({
      id,
      name,
      fields,
      createdAt: Number(raw.createdAt) > 0 ? Math.floor(Number(raw.createdAt)) : 0,
      updatedAt: Number(raw.updatedAt) > 0 ? Math.floor(Number(raw.updatedAt)) : 0,
    });
  }
  return out;
}

async function handleGetProducts(request, env) {
  const { user } = await requireAuth(request, env);
  const rows = await env.DB.prepare(
    "SELECT id, name, fields, created_at, updated_at FROM product_profiles WHERE user_id = ? ORDER BY created_at ASC, id ASC",
  )
    .bind(user.id)
    .all();
  return { products: (rows.results || []).map(productView) };
}

// 全量覆盖保存该用户的产品档案（前端合并后整体上送，避免逐条冲突）
async function handlePutProducts(request, env) {
  const { user } = await requireAuth(request, env);
  const body = await readJson(request);
  const list = normalizeProducts(body.products);
  const rows = await env.DB.prepare("SELECT id, created_at FROM product_profiles WHERE user_id = ?").bind(user.id).all();
  const existed = new Map((rows.results || []).map((r) => [r.id, r.created_at]));
  const now = Date.now();
  const stmts = [env.DB.prepare("DELETE FROM product_profiles WHERE user_id = ?").bind(user.id)];
  for (const p of list) {
    const created = existed.get(p.id) || p.createdAt || now;
    // 保留客户端更新时间用于多设备合并展示，但不允许跑到未来
    const updated = p.updatedAt ? Math.min(Math.max(p.updatedAt, created), now) : now;
    stmts.push(
      env.DB.prepare(
        "INSERT INTO product_profiles (id, user_id, name, fields, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)",
      ).bind(p.id, user.id, p.name, JSON.stringify(p.fields), created, updated),
    );
  }
  await env.DB.batch(stmts);
  const fresh = await env.DB.prepare(
    "SELECT id, name, fields, created_at, updated_at FROM product_profiles WHERE user_id = ? ORDER BY created_at ASC, id ASC",
  )
    .bind(user.id)
    .all();
  return { products: (fresh.results || []).map(productView) };
}

/* ---------------- 替换器：历史记录（登录用户云端保存） ---------------- */
const HISTORY_MAX_KEEP = 100;
const HISTORY_LIST_LIMIT = 50;
const HISTORY_PROMPT_MAX = 12000;
const HISTORY_CHANGES_MAX = 60;
function historyView(row, withBody) {
  let changes = [];
  try {
    const parsed = JSON.parse((row && row.changes) || "[]");
    if (Array.isArray(parsed)) changes = parsed;
  } catch {
    changes = [];
  }
  const base = {
    id: row.id,
    productName: row.product_name || "",
    inputPrompt: row.input_prompt || "",
    outputPrompt: row.output_prompt || "",
    changes,
    createdAt: row.created_at,
  };
  if (!withBody) {
    base.inputPrompt = base.inputPrompt.slice(0, 160);
    base.outputPrompt = "";
  }
  return base;
}
function normalizeHistoryChanges(input) {
  const out = [];
  if (!Array.isArray(input)) return out;
  for (const c of input.slice(0, HISTORY_CHANGES_MAX)) {
    if (!c || typeof c !== "object") continue;
    const field = String(c.field == null ? "" : c.field).slice(0, 40);
    const from = String(c.from == null ? "" : c.from).slice(0, 200);
    const to = String(c.to == null ? "" : c.to).slice(0, 200);
    if (!field && !from && !to) continue;
    out.push({ field, from, to });
  }
  return out;
}
export async function handleGetHistory(request, env) {
  const { user } = await requireAuth(request, env);
  const url = new URL(request.url);
  const id = String(url.searchParams.get("id") || "").trim();
  if (id) {
    const row = await env.DB.prepare("SELECT * FROM replacer_history WHERE id = ? AND user_id = ?").bind(id, user.id).first();
    if (!row) throw new HttpError(404, "这条历史记录不存在或已删除");
    return { item: historyView(row, true) };
  }
  const rows = await env.DB.prepare("SELECT * FROM replacer_history WHERE user_id = ? ORDER BY created_at DESC, id DESC LIMIT ?")
    .bind(user.id, HISTORY_LIST_LIMIT)
    .all();
  return { items: (rows.results || []).map((r) => historyView(r, false)) };
}
async function insertHistory(env, userId, body) {
  const input = String(body.inputPrompt == null ? "" : body.inputPrompt).replace(/\r\n/g, "\n").trim();
  const output = String(body.outputPrompt == null ? "" : body.outputPrompt).replace(/\r\n/g, "\n").trim();
  if (!input || !output) throw new HttpError(400, "历史记录内容不完整");
  if (input.length > HISTORY_PROMPT_MAX || output.length > HISTORY_PROMPT_MAX) throw new HttpError(400, "提示词过长，无法保存历史记录");
  const productName = String(body.productName == null ? "" : body.productName).trim().slice(0, 60);
  const changes = normalizeHistoryChanges(body.changes);
  const now = Date.now();
  const id = "h_" + now.toString(36) + Math.random().toString(36).slice(2, 10);
  await env.DB.prepare(
    "INSERT INTO replacer_history (id, user_id, product_name, input_prompt, output_prompt, changes, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
  )
    .bind(id, userId, productName, input, output, JSON.stringify(changes), now)
    .run();
  // 超出保留条数的旧记录自动清理
  try {
    await env.DB.prepare(
      "DELETE FROM replacer_history WHERE user_id = ? AND id NOT IN (SELECT id FROM replacer_history WHERE user_id = ? ORDER BY created_at DESC, id DESC LIMIT ?)",
    )
      .bind(userId, userId, HISTORY_MAX_KEEP)
      .run();
  } catch {
    /* 清理失败不影响本次保存 */
  }
  return { id, productName, inputPrompt: input, outputPrompt: output, changes, createdAt: now };
}
export async function handlePostHistory(request, env) {
  const { user } = await requireAuth(request, env);
  const body = await readJson(request);
  return { item: await insertHistory(env, user.id, body) };
}
export async function handleDeleteHistory(request, env, id) {
  const { user } = await requireAuth(request, env);
  const delId = String(id || "").trim();
  if (!delId) throw new HttpError(400, "缺少记录标识");
  const res = await env.DB.prepare("DELETE FROM replacer_history WHERE id = ? AND user_id = ?").bind(delId, user.id).run();
  if (!(res && res.meta && Number(res.meta.changes || 0) > 0)) throw new HttpError(404, "这条历史记录不存在或已删除");
  return { ok: true };
}

/* ---------------- 投稿：设计师提交模板，审核通过获得积分 ---------------- */

const CREATOR_MAX_ITEMS = 30;
const CREATOR_POINTS_MIN = 50;
const CREATOR_POINTS_MAX = 100;
const CREATOR_PENDING_LIMIT = 5;
const CREATOR_DAILY_LIMIT = 3;
const CREATOR_STATUS = { pending: "pending", approved: "approved", rejected: "rejected" };

function creatorSubmissionView(row) {
  if (!row) return null;
  let items = [];
  try {
    items = JSON.parse(row.items || "[]");
  } catch {
    items = [];
  }
  let tags = [];
  try {
    tags = JSON.parse(row.tags || "[]");
  } catch {
    tags = [];
  }
  return {
    id: row.id,
    userId: row.user_id,
    userEmail: row.user_email || "",
    userName: row.user_name || "",
    title: row.title || "",
    cat: row.cat || "",
    catName: row.cat_name || "",
    ratio: row.ratio || "",
    tags: Array.isArray(tags) ? tags : [],
    note: row.note || "",
    cover: row.cover || "",
    points: Number(row.points) || 0,
    contactName: row.contact_name || "",
    contactEmail: row.contact_email || "",
    contactPhone: row.contact_phone || "",
    contactWechat: row.contact_wechat || "",
    items: Array.isArray(items) ? items : [],
    status: row.status || "pending",
    rejectReason: row.reject_reason || "",
    pointsAwarded: Number(row.points_awarded) || 0,
    reviewedBy: row.reviewed_by || "",
    reviewedAt: row.reviewed_at || null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function creatorItemsFromBody(rawItems) {
  if (!Array.isArray(rawItems) || !rawItems.length) throw new HttpError(400, "至少需要 1 张图和对应的中文提示词");
  if (rawItems.length > CREATOR_MAX_ITEMS) throw new HttpError(400, `最多提交 ${CREATOR_MAX_ITEMS} 条`);
  const items = rawItems.map((raw, idx) => {
    const it = raw && typeof raw === "object" ? raw : {};
    const label = `第 ${idx + 1} 条`;
    const image = validateImageUrl(field(it, "image", 500, { required: true, label: `${label}图片` }), `${label}图片`);
    if (!image) throw new HttpError(400, `${label}缺少图片`);
    return {
      title: field(it, "title", 60, { label: `${label}小标题` }),
      image,
      promptZh: field(it, "promptZh", 20000, { required: true, label: `${label}中文提示词` }),
      promptEn: field(it, "promptEn", 20000, { label: `${label}英文提示词` }),
      params: field(it, "params", 5000, { label: `${label}参数建议` }),
      tips: field(it, "tips", 5000, { label: `${label}使用技巧` }),
    };
  });
  return items;
}

const CREATOR_UPLOAD_DAILY = 60;
const AVATAR_UPLOAD_DAILY = 20;

async function creatorUploadMedia(request, env) {
  const { user } = await requireAuth(request, env);
  // 登录用户每天最多上传 60 张，避免匿名/恶意刷 KV 存储
  const day = new Date(Date.now() + 8 * 3600 * 1000).toISOString().slice(0, 10);
  if (env.MEDIA && typeof env.MEDIA.get === "function") {
    const key = `cr_up:${day}:${user.id}`;
    const used = Number((await env.MEDIA.get(key)) || 0);
    if (used >= CREATOR_UPLOAD_DAILY) throw new HttpError(429, "今天上传图片次数已用完，请明天再试");
    try {
      await env.MEDIA.put(key, String(used + 1), { expirationTtl: 60 * 60 * 30 });
    } catch {
      /* 计数失败不阻塞 */
    }
  }
  // 仅允许登录用户上传图片；沿用后台的图片头校验与大小限制，key 走 covers/ 目录的随机名
  const { bytes, kind } = await readUploadedImage(request, env);
  const key = buildMediaKey(kind.ext);
  await putMedia(env, key, bytes, kind);
  return { url: `/api/media/${key}`, key, size: bytes.byteLength, type: kind.mime };
}

async function creatorListSubmissions(request, env) {
  const { user } = await requireAuth(request, env);
  const res = await env.DB.prepare(
    `SELECT s.*, c.name AS cat_name, u.email AS user_email, u.nickname AS user_name
     FROM creator_submissions s
     LEFT JOIN categories c ON c.id = s.cat
     LEFT JOIN users u ON u.id = s.user_id
     WHERE s.user_id = ? ORDER BY s.created_at DESC, s.id DESC LIMIT 100`,
  )
    .bind(user.id)
    .all();
  return { submissions: (res.results || []).map(creatorSubmissionView) };
}

// 投稿人联系方式：姓名、邮箱必填；电话/微信至少填一个，方便审核与后续沟通（仅管理员可见）
function creatorContactFromBody(body) {
  const contactName = field(body, "contactName", 30, { required: true, label: "联系人姓名" });
  const contactEmail = field(body, "contactEmail", 100, { required: true, label: "联系邮箱" });
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contactEmail)) throw new HttpError(400, "联系邮箱格式不正确");
  const contactPhone = field(body, "contactPhone", 20, { label: "联系电话" });
  if (contactPhone && !/^[0-9+\-\s()]{5,20}$/.test(contactPhone)) throw new HttpError(400, "联系电话格式不正确");
  const contactWechat = field(body, "contactWechat", 40, { label: "微信号" });
  if (!contactPhone && !contactWechat) throw new HttpError(400, "请至少填写联系电话或微信号，方便审核时联系你");
  return { contactName, contactEmail, contactPhone, contactWechat };
}

function creatorPointsFromBody(body) {
  if (body.points === undefined || body.points === null || body.points === "") return 0;
  const points = Number(body.points);
  if (!Number.isInteger(points) || points < 1 || points > 99999) throw new HttpError(400, "积分价格需为 1–99999 的整数");
  return points;
}

async function creatorCreateSubmission(request, env) {
  const { user } = await requireAuth(request, env);
  const body = await readJson(request);
  const title = field(body, "title", 100, { required: true, label: "模板标题" });
  const cat = field(body, "cat", 32, { required: true, label: "分类" });
  const catRow = await env.DB.prepare("SELECT id FROM categories WHERE id = ?").bind(cat).first();
  if (!catRow) throw new HttpError(400, "分类不存在");
  let ratio = "";
  if (body.ratio !== undefined && body.ratio !== null && String(body.ratio).trim()) {
    ratio = field(body, "ratio", 8, { label: "展示比例" }).replace(/[／/]/g, ":");
    if (ratio && !/^[1-9]\d?:[1-9]\d?$/.test(ratio)) throw new HttpError(400, "展示比例格式不正确，示例 1:1、3:4、16:9");
  }
  let tags = [];
  try {
    tags = normalizeTags(body.tags);
  } catch (e) {
    throw new HttpError(400, e.message);
  }
  const note = field(body, "note", 1000, { label: "补充说明" });
  const coverRaw = field(body, "cover", 500, { label: "封面图" });
  const cover = coverRaw ? validateImageUrl(coverRaw, "封面图") : "";
  const points = creatorPointsFromBody(body);
  const contact = creatorContactFromBody(body);
  const items = creatorItemsFromBody(body.items);
  const now = Date.now();
  // 限制待审核数量，防止批量灌水
  const pending = await env.DB.prepare("SELECT COUNT(*) AS c FROM creator_submissions WHERE user_id = ? AND status = 'pending'")
    .bind(user.id)
    .first();
  if (pending && Number(pending.c) >= CREATOR_PENDING_LIMIT) {
    throw new HttpError(429, `同时待审核的提交最多 ${CREATOR_PENDING_LIMIT} 份，请等审核完成后再提交`);
  }
  // 按北京时间自然日统计（Worker 运行在 UTC，直接 setHours(0) 会偏移 8 小时）
  const dayStart = Math.floor((now + 8 * 3600 * 1000) / 86400000) * 86400000 - 8 * 3600 * 1000;
  const today = await env.DB.prepare("SELECT COUNT(*) AS c FROM creator_submissions WHERE user_id = ? AND created_at >= ?")
    .bind(user.id, dayStart)
    .first();
  if (today && Number(today.c) >= CREATOR_DAILY_LIMIT) {
    throw new HttpError(429, `每天最多提交 ${CREATOR_DAILY_LIMIT} 份，明天再来`);
  }
  const res = await env.DB.prepare(
    `INSERT INTO creator_submissions (user_id, title, cat, ratio, tags, note, cover, points, contact_name, contact_email, contact_phone, contact_wechat, items, status, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?, ?)`,
  )
    .bind(
      user.id,
      title,
      cat,
      ratio,
      JSON.stringify(tags),
      note,
      cover,
      points,
      contact.contactName,
      contact.contactEmail,
      contact.contactPhone,
      contact.contactWechat,
      JSON.stringify(items),
      now,
      now,
    )
    .run();
  const id = res.meta && res.meta.last_row_id;
  const row = await env.DB.prepare(
    `SELECT s.*, c.name AS cat_name, u.email AS user_email, u.nickname AS user_name
     FROM creator_submissions s
     LEFT JOIN categories c ON c.id = s.cat
     LEFT JOIN users u ON u.id = s.user_id WHERE s.id = ?`,
  )
    .bind(id)
    .first();
  return { submission: creatorSubmissionView(row) };
}

async function adminListSubmissions(env, url) {
  const status = String(url.searchParams.get("status") || "").trim();
  const where = status ? "WHERE s.status = ?" : "";
  const stmt = env.DB.prepare(
    `SELECT s.*, c.name AS cat_name, u.email AS user_email, u.nickname AS user_name
     FROM creator_submissions s
     LEFT JOIN categories c ON c.id = s.cat
     LEFT JOIN users u ON u.id = s.user_id ${where}
     ORDER BY CASE s.status WHEN 'pending' THEN 0 ELSE 1 END, s.created_at DESC, s.id DESC LIMIT 200`,
  );
  const res = await (status ? stmt.bind(status) : stmt).all();
  return { submissions: (res.results || []).map(creatorSubmissionView) };
}

async function adminReviewSubmission(request, env) {
  const { user: admin } = await requireAdmin(request, env);
  const body = await readJson(request);
  const id = Number(body.id);
  if (!Number.isInteger(id) || id <= 0) throw new HttpError(400, "提交记录不存在");
  const action = String(body.action || "").trim();
  if (action !== "approve" && action !== "reject") throw new HttpError(400, "审核操作不正确");
  const row = await env.DB.prepare("SELECT * FROM creator_submissions WHERE id = ?").bind(id).first();
  if (!row) throw new HttpError(404, "提交记录不存在");
  if (row.status !== "pending") throw new HttpError(409, "该提交已审核过，不能重复处理");
  const now = Date.now();
  if (action === "reject") {
    const reason = field(body, "reason", 300, { label: "驳回理由" }) || "内容不符合投稿要求";
    await env.DB.prepare(
      "UPDATE creator_submissions SET status = 'rejected', reject_reason = ?, reviewed_by = ?, reviewed_at = ?, updated_at = ? WHERE id = ? AND status = 'pending'",
    )
      .bind(reason, admin.email, now, now, id)
      .run();
  } else {
    const points = Number(body.points);
    if (!Number.isInteger(points) || points < CREATOR_POINTS_MIN || points > CREATOR_POINTS_MAX) {
      throw new HttpError(400, `通过奖励积分需为 ${CREATOR_POINTS_MIN}–${CREATOR_POINTS_MAX} 的整数`);
    }
    // 事务式更新：只有待审核状态才会变更，避免并发重复发积分
    const upd = await env.DB.prepare(
      "UPDATE creator_submissions SET status = 'approved', points_awarded = ?, reject_reason = '', reviewed_by = ?, reviewed_at = ?, updated_at = ? WHERE id = ? AND status = 'pending'",
    )
      .bind(points, admin.email, now, now, id)
      .run();
    if (!upd.meta || !upd.meta.changes) throw new HttpError(409, "该提交已审核过，不能重复处理");
    await env.DB.prepare("UPDATE users SET points = points + ?, updated_at = ? WHERE id = ?")
      .bind(points, now, row.user_id)
      .run();
  }
  const fresh = await env.DB.prepare(
    `SELECT s.*, c.name AS cat_name, u.email AS user_email, u.nickname AS user_name
     FROM creator_submissions s
     LEFT JOIN categories c ON c.id = s.cat
     LEFT JOIN users u ON u.id = s.user_id WHERE s.id = ?`,
  )
    .bind(id)
    .first();
  return { submission: creatorSubmissionView(fresh) };
}

/* ---------------- 替换器：AI 智能替换（Workers AI） ---------------- */

const REPLACER_AI_MAX_CHARS = 6000;
const REPLACER_AI_FREE_DAILY = 3; // 每个 AI 功能每天免费次数（必须登录，按账号统计：AI 精准替换、产品信息识别各自独立 3 次）
const REPLACER_AI_PRICE_POINTS = 5; // 超出免费次数后每次消耗的积分
const REPLACER_AI_GLOBAL_LIMIT_DEFAULT = 800; // 全站每日 AI 调用总上限（保护模型费用），可用 env.REPLACER_AI_DAILY_GLOBAL 覆盖
const PRODUCT_AI_MAX_IMAGES = 3; // 产品信息识别：最多上传 3 张图（正面 / 侧面 / 背面）
const PRODUCT_AI_MAX_IMAGE_BYTES = 3 * 1024 * 1024; // 单张图上限 3MB（前端会先压缩到 ~1MB 再上传）
const DEEPSEEK_API_URL = "https://api.deepseek.com/chat/completions";
// 未配置 DeepSeek 或调用失败时的 Workers AI 备用模型
const REPLACER_AI_MODELS = ["@cf/openai/gpt-oss-20b", "@cf/qwen/qwen3.8-27b"];
// 产品信息识别（看图）：DeepSeek 支持视觉时用 DeepSeek，否则用 Workers AI 视觉模型
const PRODUCT_AI_MODELS = ["@cf/meta/llama-3.2-11b-vision-instruct", "@cf/meta/llama-4-scout-17b-16e-instruct"];
const AI_KIND_REPLACE = "replace";
const AI_KIND_RECOGNIZE = "recognize";

function normalizeReplacerProduct(raw) {
  const name = String((raw && raw.name) || "").replace(/[\u0000-\u001f]/g, " ").trim().slice(0, 60);
  const src = raw && raw.fields && typeof raw.fields === "object" && !Array.isArray(raw.fields) ? raw.fields : {};
  const fields = {};
  for (const rawKey of Object.keys(src).slice(0, 30)) {
    const key = String(rawKey).replace(/[\u0000-\u001f]/g, " ").trim().slice(0, 20);
    if (!key || key === "关键词替换" || key in fields) continue;
    const val = String(src[rawKey] == null ? "" : src[rawKey])
      .replace(/[\u0000-\u001f]/g, " ")
      .trim()
      .slice(0, 200);
    if (val) fields[key] = val;
  }
  return { name, fields };
}

function replacerAiMessages(prompt, product, concise = false) {
  const profile = Object.entries(product.fields)
    .map(([k, v]) => `- ${k}：${v}`)
    .join("\n");
  const user = ["【提示词】", prompt, "", "【产品档案】", "产品名：" + (product.name || ""), profile].join("\n");
  let system;
  if (concise) {
    // 长提示词：系统指令尽量短，减少首字延迟；模型只回改动片段，由服务端落回原文
    system = [
      "你是电商设计提示词的产品信息替换助手：把提示词里绑定的旧产品名、品牌、规格、卖点、包装、颜色、人群、场景、价格，替换成产品档案里的值；旧品牌只换品牌词本身，保留字体位置说明。档案没有的信息不要编。除产品信息外其余文字逐字保留。",
      "只输出 JSON，不要 markdown：{\"edits\":[{\"old\":\"原文片段\",\"new\":\"新内容\",\"field\":\"字段名\"}]}。old 必须原样出现在提示词中，不超过 30 字；其他字段的 old 需在原文中只出现一次；同一旧品牌名/旧产品名在提示词中多次出现时，只需给出一条 old 为旧值本身的 edit（field 填「品牌」或「产品名」），工具会自动全部替换。",
    ].join("\n");
  } else {
    system = [
      "你是电商设计提示词的「产品信息替换助手」。用户会给你一段提示词（可能来自任何网站或 AI，格式不固定）和一个产品档案。",
      "你的唯一任务：把提示词里所有与具体产品绑定的信息，替换成产品档案里的信息。",
      "需要替换的内容包括：产品名、品牌名、规格、卖点、包装材质、主色、目标人群、使用场景、价格，以及提示词里写死的旧品牌名或旧产品名。",
      "常见的待替换写法有：[产品名]、【品牌】、{{规格}}、空括号 []、【】、（）、下划线、XXX，以及「产品名 []」「卖点 [] [] []」「品牌logo [LunaSol，思源黑体小字左上角]」「规格：500g」这类自然写法。",
      "对于「品牌logo [旧品牌，字体与位置说明]」这种写法，只替换旧品牌词本身，保留后面的字体与位置说明。",
      "如果产品档案里的某个字段包含多个卖点（用顿号、逗号、斜杠分隔），依次填入提示词里连续的空位；提示词没有对应位置时不要强行插入。",
      "产品档案里没有的信息绝对不要编造，保持原文。",
      "除产品信息外，其余文字必须逐字保留：画面描述、风格、光影、构图、字体、比例、屏数、排除项、编号、标点、换行、英文说明都不要改写、润色、删减或新增。",
      "如果整段提示词没有任何具体产品信息可替换，就原样返回。",
      "只输出 JSON，不要 markdown 代码块，不要解释。优先输出改动列表，格式：{\"edits\":[{\"old\":\"提示词中出现的原文片段（原样照抄，长度控制在 30 字以内，能在提示词中唯一匹配（旧品牌名/旧产品名多处出现时，old 可直接填旧值本身，field 填「品牌」或「产品名」，工具会全部替换））\",\"new\":\"替换后的内容\",\"field\":\"字段名\"}]}；只有改动特别多或无法用片段表达时，才输出 {\"prompt\":\"替换后的完整提示词\",\"changes\":[...]}。",
    ].join("\n");
  }
  return [
    { role: "system", content: system },
    { role: "user", content: user },
  ];
}

function aiResponseText(out) {
  if (!out) return "";
  if (typeof out === "string") return out;
  if (typeof out.response === "string") return out.response;
  if (Array.isArray(out.choices) && out.choices[0]) {
    const c = out.choices[0];
    if (c.message && typeof c.message.content === "string") return c.message.content;
    if (typeof c.text === "string") return c.text;
  }
  if (out.result && typeof out.result.response === "string") return out.result.response;
  return "";
}

function parseAiJson(raw) {
  let t = String(raw || "").trim();
  t = t.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/i, "").trim();
  const a = t.indexOf("{");
  const b = t.lastIndexOf("}");
  if (a === -1 || b <= a) return null;
  try {
    return JSON.parse(t.slice(a, b + 1));
  } catch {
    return null;
  }
}

// 自然日按北京时间划分
function replacerAiDay() {
  return new Date(Date.now() + 8 * 3600 * 1000).toISOString().slice(0, 10);
}
function replacerAiGlobalLimit(env) {
  const n = Number(env && env.REPLACER_AI_DAILY_GLOBAL);
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : REPLACER_AI_GLOBAL_LIMIT_DEFAULT;
}
function aiKindLabel(kind) {
  return kind === AI_KIND_RECOGNIZE ? "AI 识别产品信息" : "AI 精准替换";
}
async function aiUsageRow(env, day, userId, kind) {
  const row = await env.DB.prepare("SELECT free_used, paid_used FROM replacer_ai_usage WHERE day = ? AND user_id = ? AND ip = ?")
    .bind(day, userId, kind === AI_KIND_RECOGNIZE ? AI_KIND_RECOGNIZE : "")
    .first();
  return { freeUsed: Number((row && row.free_used) || 0), paidUsed: Number((row && row.paid_used) || 0) };
}
// 计次键：replace 用空串（兼容旧数据：旧版登录用户 ip 列为 ''），recognize 用 'recognize'；两者都满足旧唯一索引 (day,user_id,ip)
function aiUsageKey(kind) {
  return kind === AI_KIND_RECOGNIZE ? AI_KIND_RECOGNIZE : "";
}
async function aiUsagePayload(env, ctx) {
  const base = {
    available: ctx.available,
    freeLimit: REPLACER_AI_FREE_DAILY,
    pricePoints: REPLACER_AI_PRICE_POINTS,
    loggedIn: !!ctx.user,
    unlimited: !!ctx.unlimited,
    kind: ctx.kind,
    kindLabel: aiKindLabel(ctx.kind),
    billed: ctx.kind !== AI_KIND_RECOGNIZE, // 产品信息 AI 识别免费使用，不计次、不扣积分
  };
  let localPoints = 0;
  if (ctx.user) {
    const u = await env.DB.prepare("SELECT points FROM users WHERE id = ?").bind(ctx.user.id).first();
    localPoints = Number((u && u.points) || 0);
  }
  if (!ctx.user) return { ...base, freeUsed: 0, freeLeft: 0, paidUsed: 0, localPoints };
  if (ctx.unlimited) return { ...base, freeUsed: 0, freeLeft: REPLACER_AI_FREE_DAILY, paidUsed: 0, localPoints };
  const used = await aiUsageRow(env, ctx.day, ctx.user.id, ctx.kind);
  return {
    ...base,
    freeUsed: used.freeUsed,
    freeLeft: Math.max(0, REPLACER_AI_FREE_DAILY - used.freeUsed),
    paidUsed: used.paidUsed,
    localPoints,
  };
}
// 额度接口：必须登录；返回 AI 精准替换与产品识别的当天额度（各自独立 3 次免费，之后 5 积分/次）
export async function replacerAiQuota(request, env) {
  if (!env.DB) throw new HttpError(503, "服务尚未就绪");
  const user = await requireAiUser(request, env);
  // AI 计费对所有账号（含管理员）一律按规则执行：每天 3 次免费，之后 5 积分/次；不提供免扣
  const unlimited = false;
  const day = replacerAiDay();
  const hasReplaceModel = !!(env.DEEPSEEK_API_KEY || env.REPLACER_AI_MODEL || (env.AI && typeof env.AI.run === "function"));
  const hasProductModel = !!(env.PRODUCT_AI_KEY || (env.AI && typeof env.AI.run === "function"));
  const replace = await aiUsagePayload(env, { user, unlimited, day, kind: AI_KIND_REPLACE, available: hasReplaceModel });
  const recognize = await aiUsagePayload(env, { user, unlimited, day, kind: AI_KIND_RECOGNIZE, available: hasProductModel });
  return { ...replace, features: { replace, recognize } };
}
// 可用积分：站内积分（投稿 / 兑换码） + 一人付管理的积分余额
async function aiBalance(env, userId) {
  const u = await env.DB.prepare("SELECT points FROM users WHERE id = ?").bind(userId).first();
  const local = Math.max(0, Number((u && u.points) || 0));
  let opc = 0;
  const keys = opcpayKeys(env);
  if (keys.points) {
    try {
      const access = await opcpayAccess(env, keys.points, opcpayUserId(userId), REPLACER_AI_PRICE_POINTS, { timeoutMs: 8000 });
      if (access && access.access_granted === true && access.requires_consumption !== false) {
        opc = Math.max(0, Number(access.remaining) || 0);
      }
    } catch {
      opc = 0;
    }
  }
  return { local, opc, total: local + opc };
}
// 扣 REPLACER_AI_PRICE_POINTS 积分：优先站内积分，不足时调一人付 /consume 核销；同一天同一功能同一付费序号使用同一幂等键，超时重试不会重复扣
async function chargeAiPoints(env, userId, day, kind, paidSeq) {
  const now = Date.now();
  const res = await env.DB.prepare("UPDATE users SET points = points - ?, updated_at = ? WHERE id = ? AND points >= ?")
    .bind(REPLACER_AI_PRICE_POINTS, now, userId, REPLACER_AI_PRICE_POINTS)
    .run();
  if (res && res.meta && Number(res.meta.changes || 0) > 0) return { ok: true, channel: "local" };
  const keys = opcpayKeys(env);
  if (!keys.points) return { ok: false, code: "INSUFFICIENT" };
  const opUser = opcpayUserId(userId);
  let access = null;
  try {
    access = await opcpayAccess(env, keys.points, opUser, REPLACER_AI_PRICE_POINTS, { timeoutMs: 8000 });
  } catch {
    return { ok: false, code: "PENDING" };
  }
  if (!(access && access.access_granted === true && access.requires_consumption !== false && Number(access.remaining) >= REPLACER_AI_PRICE_POINTS)) {
    return { ok: false, code: "INSUFFICIENT" };
  }
  const idem = "rpl-" + (kind === AI_KIND_RECOGNIZE ? "rec" : "rep") + "-" + userId + "-" + String(day).replace(/-/g, "") + "-" + paidSeq;
  let out;
  try {
    out = await opcpayConsume(env, keys.points, {
      user_id: opUser,
      idempotency_key: idem,
      amount: REPLACER_AI_PRICE_POINTS,
      reason: aiKindLabel(kind) + " 1 次",
    });
  } catch {
    return { ok: false, code: "PENDING" };
  }
  const ok = !!(
    out &&
    out.status === "SUCCEEDED" &&
    out.confirmed === true &&
    String(out.idempotency_key || "") === idem &&
    Number(out.consumed) === REPLACER_AI_PRICE_POINTS
  );
  if (ok) return { ok: true, channel: "opcpay" };
  const text = `${(out && out.message) || ""} ${(out && out.reason_code) || ""}`;
  if (out && out.status === "FAILED" && /余额|不足|额度|quota|insufficient/i.test(text)) return { ok: false, code: "INSUFFICIENT" };
  return { ok: false, code: "PENDING" };
}

// AI 功能统一要求登录：未登录返回 401 + code=LOGIN_REQUIRED，前端据此弹出登录
async function requireAiUser(request, env) {
  const auth = await authenticate(request, env);
  if (!auth || !auth.user) throw new HttpError(401, "请先登录后再使用 AI 功能", { code: "LOGIN_REQUIRED" });
  return auth.user;
}
// 统一占用一次额度（必须登录）：返回 { mode, rollback(), charge() }
// 免费次数内：占用 free_used（模型失败时 rollback 退回）；用完后：模型成功再 charge 扣积分（站内积分 / 一人付）
async function reserveAiQuota(env, ctx) {
  const { user, unlimited, day, kind } = ctx;
  if (!user) throw new HttpError(401, "请先登录后再使用 AI 功能", { code: "LOGIN_REQUIRED" });
  if (unlimited) return { mode: "unlimited", rollback: async () => {}, charge: async () => ({ charged: 0, channel: "unlimited" }) };
  // 产品信息 AI 识别：免费使用，不计免费次数、不扣积分；仅保留全站每日总额度保护（防止被刷量）
  if (kind === AI_KIND_RECOGNIZE) {
    const gLimit = replacerAiGlobalLimit(env);
    const gRow = await env.DB.prepare("SELECT COALESCE(SUM(free_used + paid_used), 0) AS n FROM replacer_ai_usage WHERE day = ? AND user_id > 0").bind(day).first();
    if (Number((gRow && gRow.n) || 0) >= gLimit) throw new HttpError(429, "今日 AI 服务的额度已用完，请明天再来");
    return { mode: "free_feature", rollback: async () => {}, charge: async () => ({ charged: 0, channel: "free_feature" }) };
  }
  // 全站每日总额度保护（防止被刷量或密钥被滥用）
  const limit = replacerAiGlobalLimit(env);
  const g = await env.DB.prepare("SELECT COALESCE(SUM(free_used + paid_used), 0) AS n FROM replacer_ai_usage WHERE day = ? AND user_id > 0").bind(day).first();
  if (Number((g && g.n) || 0) >= limit) throw new HttpError(429, "今日 AI 服务的额度已用完，请明天再来");

  const now = Date.now();
  const userId = user.id;
  const key = aiUsageKey(kind);
  await env.DB.prepare(
    "INSERT INTO replacer_ai_usage (day, user_id, ip, kind, free_used, paid_used, updated_at) VALUES (?, ?, ?, ?, 0, 0, ?) ON CONFLICT(day, user_id, ip) DO NOTHING",
  )
    .bind(day, userId, key, kind, now)
    .run();
  const upd = await env.DB.prepare(
    "UPDATE replacer_ai_usage SET free_used = free_used + 1, updated_at = ? WHERE day = ? AND user_id = ? AND ip = ? AND free_used < ?",
  )
    .bind(now, day, userId, key, REPLACER_AI_FREE_DAILY)
    .run();
  const changed = upd && upd.meta ? Number(upd.meta.changes || 0) : 0;
  const rollback = async () => {
    try {
      await env.DB.prepare(
        "UPDATE replacer_ai_usage SET free_used = CASE WHEN free_used > 0 THEN free_used - 1 ELSE 0 END, updated_at = ? WHERE day = ? AND user_id = ? AND ip = ?",
      )
        .bind(Date.now(), day, userId, key)
        .run();
    } catch {
      /* 回滚失败：仅损失一次免费额度，不影响用户 */
    }
  };
  if (changed > 0) {
    return { mode: "free", rollback, charge: async () => ({ charged: 0, channel: "free" }) };
  }
  // 免费次数已用完：需要有足够积分
  const bal = await aiBalance(env, userId);
  if (bal.total < REPLACER_AI_PRICE_POINTS) {
    const label = aiKindLabel(kind);
    throw new HttpError(
      402,
      `今日${label} ${REPLACER_AI_FREE_DAILY} 次免费已用完，继续使用需 ${REPLACER_AI_PRICE_POINTS} 积分/次（当前可用 ${bal.total} 积分），请先充值或使用兑换码`,
      { code: "AI_NEED_POINTS", need: REPLACER_AI_PRICE_POINTS, have: bal.total, freeLimit: REPLACER_AI_FREE_DAILY, kind },
    );
  }
  return {
    mode: "points",
    rollback: async () => {},
    charge: async () => {
      // 原子取号：并发付费请求各自拿到唯一序号，避免共用同一幂等键只扣一次
      const seqRow = await env.DB.prepare(
        "UPDATE replacer_ai_usage SET paid_used = paid_used + 1, updated_at = ? WHERE day = ? AND user_id = ? AND ip = ? RETURNING paid_used",
      )
        .bind(Date.now(), day, userId, key)
        .first();
      const paidSeq = Number(seqRow && seqRow.paid_used) || 0;
      if (!paidSeq) throw new HttpError(502, "AI 计费暂时不可用，请稍后重试");
      const pay = await chargeAiPoints(env, userId, day, kind, paidSeq);
      if (!pay.ok) {
        if (pay.code === "INSUFFICIENT") {
          try {
            await env.DB.prepare(
              "UPDATE replacer_ai_usage SET paid_used = CASE WHEN paid_used = ? THEN paid_used - 1 ELSE paid_used END, updated_at = ? WHERE day = ? AND user_id = ? AND ip = ?",
            )
              .bind(paidSeq, Date.now(), day, userId, key)
              .run();
          } catch {
            /* 回滚失败只影响当天已用次数展示 */
          }
          throw new HttpError(402, "积分不足，无法完成本次 AI 操作，请先充值或使用兑换码", {
            code: "AI_NEED_POINTS",
            need: REPLACER_AI_PRICE_POINTS,
            have: 0,
            freeLimit: REPLACER_AI_FREE_DAILY,
            kind,
          });
        }
        throw new HttpError(502, "积分扣减确认中，请稍后重试（不会重复扣费）", { code: "AI_CHARGE_PENDING" });
      }
      return { charged: REPLACER_AI_PRICE_POINTS, channel: pay.channel === "opcpay" ? "opcpay" : "points" };
    },
  };
}

async function deepseekReplace(env, prompt, messages) {
  const key = String(env.DEEPSEEK_API_KEY || "").trim();
  if (!key) throw new Error("deepseek key missing");
  const model = String(env.DEEPSEEK_MODEL || "").trim() || "deepseek-chat";
  const timeoutMs = prompt.length > 1500 ? 40000 : 30000;
  let timer;
  try {
    const out = await Promise.race([
      fetch(DEEPSEEK_API_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: "Bearer " + key },
        body: JSON.stringify({
          model,
          messages,
          temperature: 0.1,
          max_tokens: 4096,
          response_format: { type: "json_object" },
          stream: false,
        }),
      }),
      new Promise((_, reject) => {
        timer = setTimeout(() => reject(new Error("timeout")), timeoutMs);
      }),
    ]);
    if (!out || !out.ok) {
      let detail = "";
      try {
        detail = (await out.text()).slice(0, 200);
      } catch {
        detail = "";
      }
      throw new Error("HTTP " + (out ? out.status : "0") + (detail ? " " + detail : ""));
    }
    const data = await out.json();
    const text = aiResponseText(data);
    if (!text) throw new Error("empty response");
    return text;
  } finally {
    clearTimeout(timer);
  }
}
async function callReplacerModel(env, prompt, product) {
  const errors = [];
  const messages = replacerAiMessages(prompt, product, prompt.length > 450);
  const interpret = (text, model) => {
    const parsed = parseAiJson(text);
    if (!parsed) return { error: model + ": non-json (" + String(text || "").length + " chars)" };
    if (Array.isArray(parsed.edits) && parsed.edits.length) {
      const applied = applyReplacerEdits(prompt, parsed.edits);
      if (applied.changes.length) {
        return { result: { prompt: applied.prompt.slice(0, 24000), changes: applied.changes, model } };
      }
      return { error: model + ": edits did not match" };
    }
    if (parsed.prompt && String(parsed.prompt) !== prompt) {
      const changes = Array.isArray(parsed.changes)
        ? parsed.changes.slice(0, 20).map((c) => ({
            field: String((c && c.field) || "信息").slice(0, 20),
            from: String((c && c.from) || "").slice(0, 120),
            to: String((c && c.to) || "").slice(0, 120),
          }))
        : [];
      return { result: { prompt: String(parsed.prompt).slice(0, 24000), changes, model } };
    }
    return { error: model + ": empty changes (" + String(text || "").length + " chars)" };
  };
  // 1) DeepSeek（优先）
  if (env.DEEPSEEK_API_KEY) {
    const model = String(env.DEEPSEEK_MODEL || "").trim() || "deepseek-chat";
    try {
      const text = await deepseekReplace(env, prompt, messages);
      const parsed = interpret(text, model);
      if (parsed.result) return parsed.result;
      errors.push(parsed.error);
    } catch (e) {
      errors.push("deepseek: " + ((e && (e.message || String(e))) || "unknown"));
    }
  }
  // 2) Workers AI 备用模型（如已绑定 env.AI）
  if (env.AI && typeof env.AI.run === "function") {
    const models = Array.from(new Set([String(env.REPLACER_AI_MODEL || "").trim(), ...REPLACER_AI_MODELS].filter(Boolean)));
    const perModelMs = prompt.length > 1500 ? 12000 : 14000;
    const totalBudgetMs = prompt.length > 1500 ? 24000 : 28000;
    const started = Date.now();
    for (const model of models) {
      const remain = totalBudgetMs - (Date.now() - started);
      if (remain < 3000) break;
      const limit = Math.min(perModelMs, remain);
      let timer;
      try {
        const out = await Promise.race([
          env.AI.run(model, { messages, temperature: 0.1, max_tokens: 2048 }),
          new Promise((_, reject) => {
            timer = setTimeout(() => reject(new Error("timeout")), limit);
          }),
        ]);
        clearTimeout(timer);
        const parsed = interpret(aiResponseText(out), model);
        if (parsed.result) return parsed.result;
        errors.push(parsed.error);
      } catch (e) {
        clearTimeout(timer);
        errors.push(model + ": " + ((e && (e.message || String(e))) || "unknown"));
      }
    }
  }
  const err = new Error(errors.join(" | ") || "no model");
  err.replacerAiErrors = errors;
  throw err;
}

export async function handleReplacerAi(request, env) {
  const hasModel = !!(env.DEEPSEEK_API_KEY || env.REPLACER_AI_MODEL || (env.AI && typeof env.AI.run === "function"));
  if (!hasModel) throw new HttpError(503, "AI 精准替换暂未开启，请稍后再试");
  if (!env.DB) throw new HttpError(503, "服务尚未就绪，请稍后重试");
  const user = await requireAiUser(request, env);
  const body = await readJson(request);
  const prompt = String(body.prompt == null ? "" : body.prompt)
    .replace(/\r\n/g, "\n")
    .trim();
  if (!prompt) throw new HttpError(400, "请先粘贴提示词");
  if (prompt.length > REPLACER_AI_MAX_CHARS) throw new HttpError(400, "提示词超过 6000 字，请分段后再用 AI 替换");
  const product = normalizeReplacerProduct(body.product);
  if (!product.name && !Object.keys(product.fields).length) throw new HttpError(400, "请先填写产品信息");
  if (product.name && !product.fields["产品名"]) product.fields["产品名"] = product.name;
  if (product.name && !product.fields["品牌"]) product.fields["品牌"] = product.name;

  // AI 计费对所有账号（含管理员）一律按规则执行：每天 3 次免费，之后 5 积分/次；不提供免扣
  const unlimited = false;
  const day = replacerAiDay();
  const quotaCtx = { user, unlimited, day, kind: AI_KIND_REPLACE };
  const gate = await reserveAiQuota(env, quotaCtx);

  let ai = null;
  try {
    ai = await callReplacerModel(env, prompt, product);
  } catch (e) {
    ai = null;
  }
  if (!ai) {
    // 模型不可用/超时：不扣次数、不扣积分，直接提示稍后重试
    await gate.rollback();
    throw new HttpError(502, "AI 精准替换暂时不可用，请稍后再试");
  }
  // AI 成功：免费次数用完后扣积分（先扣费成功才返回结果）
  const paid = await gate.charge();
  // 扣费成功后再保存历史记录（失败不影响本次替换结果）
  let historyId = "";
  try {
    const saved = await insertHistory(env, user.id, { inputPrompt: prompt, outputPrompt: ai.prompt, productName: product.name, changes: ai.changes });
    historyId = saved.id;
  } catch {
    historyId = "";
  }
  return {
    prompt: ai.prompt,
    changes: ai.changes,
    model: ai.model,
    source: "ai",
    charged: paid.charged,
    channel: paid.channel,
    quota: await aiUsagePayload(env, quotaCtx),
    historyId,
  };
}

/* ---------------- 产品信息 AI 识别（上传正面/侧面/背面图 → 自动填写产品档案字段） ---------------- */

const PRODUCT_FIELD_CANON = (() => {
  const map = {};
  const groups = {
    产品名: ["产品名", "产品名称", "品名", "商品名", "product_name", "product name", "product", "name"],
    品牌: ["品牌", "品牌名", "brand"],
    规格: ["规格", "净含量", "容量", "净重", "spec", "net_content", "net content", "size", "volume", "weight"],
    核心卖点: ["核心卖点", "卖点", "卖点文案", "selling_point", "selling points", "highlights", "highlight"],
    包装材质: ["包装材质", "包装", "材质", "material", "package"],
    主色: ["主色", "主色调", "颜色", "color", "colour"],
    目标人群: ["目标人群", "人群", "适用人群", "audience", "target audience"],
    场景: ["场景", "使用场景", "适用场景", "scene", "occasion"],
    价格: ["价格", "售价", "price"],
    产品类型: ["产品类型", "品类", "product_type", "category"],
    包装形态: ["包装形态", "包装形式", "包装规格", "package_type"],
    产品形态: ["产品形态", "剂型", "形态", "form", "format"],
    口味口感: ["口味口感", "口味", "口感", "flavor", "taste"],
    成分功效: ["成分功效", "成分", "配料", "配料表", "功效", "ingredients", "composition"],
    产地溯源: ["产地溯源", "产地", "原产地", "溯源", "origin"],
    保质期: ["保质期", "有效期", "shelf_life", "shelf life", "expiry"],
    储存方式: ["储存方式", "储存条件", "保存方式", "storage"],
    用法用量: ["用法用量", "食用方法", "使用方法", "使用说明", "usage", "directions"],
    生产商: ["生产商", "生产企业", "生产厂家", "制造商", "manufacturer", "producer"],
    许可证号: ["许可证号", "生产许可证", "SC", "生产许可", "license"],
    条形码: ["条形码", "条码", "barcode", "ean"],
    关键词替换: [],
  };
  for (const [canon, names] of Object.entries(groups)) {
    map[canon.toLowerCase()] = canon;
    for (const n of names) map[String(n).toLowerCase()] = canon;
  }
  return map;
})();
function canonProductField(raw) {
  const key = String(raw || "").trim().toLowerCase();
  if (PRODUCT_FIELD_CANON[key]) return PRODUCT_FIELD_CANON[key];
  for (const [k, v] of Object.entries(PRODUCT_FIELD_CANON)) {
    if (k && (key.includes(k) || k.includes(key)) && key.length >= 2) return v;
  }
  return "";
}

// 解析图片 data URL（image/jpeg|png|webp）→ { mediaType, b64, bytes }
function parseImageDataUrl(raw) {
  const s = String(raw || "").trim();
  const m = /^data:(image\/(?:jpeg|jpg|png|webp));base64,([A-Za-z0-9+/=\s]+)$/i.exec(s);
  if (!m) return null;
  let mediaType = m[1].toLowerCase();
  if (mediaType === "image/jpg") mediaType = "image/jpeg";
  const b64 = m[2].replace(/\s+/g, "");
  if (!b64) return null;
  const bytes = Math.floor((b64.length * 3) / 4) - (b64.endsWith("==") ? 2 : b64.endsWith("=") ? 1 : 0);
  return { mediaType, b64, bytes };
}
// 规范化产品识别请求里的图片：最多 3 张（正面/侧面/背面），单张 ≤ 3MB，总 base64 ≤ 9MB
function normalizeProductImages(raw) {
  if (!Array.isArray(raw)) return [];
  const out = [];
  let total = 0;
  for (const item of raw.slice(0, PRODUCT_AI_MAX_IMAGES + 2)) {
    if (out.length >= PRODUCT_AI_MAX_IMAGES) break;
    const src = typeof item === "string" ? item : item && item.src;
    const side = typeof item === "string" ? "" : String((item && item.side) || "").slice(0, 10);
    const parsed = parseImageDataUrl(src);
    if (!parsed) throw new HttpError(400, "图片格式不支持，请上传 JPG / PNG / WebP 图片");
    if (parsed.bytes > PRODUCT_AI_MAX_IMAGE_BYTES) throw new HttpError(400, "单张图片不能超过 3MB，请压缩后再试");
    total += parsed.b64.length;
    if (total > 9 * 1024 * 1024) throw new HttpError(400, "图片过大，请压缩后再试");
    out.push({ side, ...parsed });
  }
  return out;
}
function productAiMessages(images) {
  const sides = images.map((im) => im.side).filter(Boolean);
  const sideText = sides.length ? `（按上传顺序：${images.map((im, i) => im.side || `图${i + 1}`).join("、")}）` : "";
  const system = [
    "你是电商产品信息录入助手。用户会上传产品包装或产品正面、侧面、背面的照片。",
    "请从图片中尽量准确地识别并提取产品信息，只输出一个 JSON 对象，不要 markdown 代码块，不要多余解释。",
    "JSON 字段固定为 product_name（产品名）、brand（品牌）、spec（规格/净含量）、selling_points（用 1-3 句简短中文总结核心卖点，只能依据包装上可见信息，例如成分/功效/工艺/适用人群）、packaging_material（包装材质）、main_color（主色）、target_audience（目标人群）、scene（使用场景）、price（价格，包装上没有就留空）、product_type（产品类型）、package_form（包装形态，如 礼盒/袋装/瓶装）、product_form（产品形态，如 膏体/颗粒/液体/固体）、flavor（口味口感）、ingredients（成分功效，含配料表与功效）、origin（产地溯源，原产地/产区）、shelf_life（保质期）、storage（储存方式）、usage（用法用量）、manufacturer（生产商）、license（生产许可证号）、barcode（条形码）。",
    "所有字段值用简体中文；看不清或图片中没有的信息必须留空字符串，绝对不要编造；条形码、许可证号、标准号只在清晰可读时填写。",
    "示例：{\"product_name\":\"\",\"brand\":\"\",\"spec\":\"\",\"selling_points\":\"\",\"packaging_material\":\"\",\"main_color\":\"\",\"target_audience\":\"\",\"scene\":\"\",\"price\":\"\",\"product_type\":\"\",\"package_form\":\"\",\"product_form\":\"\",\"flavor\":\"\",\"ingredients\":\"\",\"origin\":\"\",\"shelf_life\":\"\",\"storage\":\"\",\"usage\":\"\",\"manufacturer\":\"\",\"license\":\"\",\"barcode\":\"\"}",
  ].join("\n");
  const content = [
    { type: "text", text: `请识别这些产品图片${sideText}上的产品信息，按指定 JSON 返回。` },
    ...images.map((im) => ({ type: "image_url", image_url: { url: `data:${im.mediaType};base64,${im.b64}` } })),
  ];
  return [
    { role: "system", content: system },
    { role: "user", content },
  ];
}
// 把模型 JSON 归一为 { fields: {中文标签: 值}, name }
function interpretProductInfo(parsed) {
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return null;
  const src = parsed.fields && typeof parsed.fields === "object" ? { ...parsed, ...parsed.fields } : parsed;
  const fields = {};
  let used = 0;
  for (const [rawKey, rawVal] of Object.entries(src)) {
    if (rawKey === "fields") continue;
    const key = canonProductField(rawKey);
    if (!key || key === "关键词替换") continue;
    let val = rawVal;
    if (Array.isArray(val)) val = val.map((x) => String(x == null ? "" : x).trim()).filter(Boolean).join("、");
    else if (val && typeof val === "object") continue;
    val = cleanProductText(val, 300);
    if (!val || val === "-" || val === "null") continue;
    if (Object.prototype.hasOwnProperty.call(fields, key)) {
      if (fields[key].includes(val)) continue;
      val = cleanProductText(fields[key] + "；" + val, 300);
    }
    used += key.length + val.length;
    if (used > 4000) break;
    fields[key] = val;
    if (Object.keys(fields).length >= 20) break;
  }
  const name = cleanProductText(fields["产品名"] || parsed.product_name || parsed.name || "", 60);
  const cleaned = {};
  for (const [k, v] of Object.entries(fields)) if (k !== "产品名") cleaned[k] = v;
  if (!name && !Object.keys(cleaned).length) return null;
  return { name, fields: cleaned };
}
// 调视觉模型识别产品信息：优先 PRODUCT_AI_KEY（兼容 OpenAI 视觉接口），否则 Workers AI 视觉模型
async function callProductVisionModel(env, images) {
  const errors = [];
  const messages = productAiMessages(images);
  const trim = (parsed, model) => {
    const out = interpretProductInfo(parsed);
    if (!out) return { error: model + ": empty/invalid result" };
    return { result: { ...out, model } };
  };
  // 1) 兼容 OpenAI 视觉接口的密钥（与替换用的 DEEPSEEK_API_KEY 分开，避免误用纯文本模型）
  const pkey = String(env.PRODUCT_AI_KEY || "").trim();
  if (pkey) {
    const model = String(env.PRODUCT_AI_MODEL || "").trim() || "deepseek-chat";
    const url = String(env.PRODUCT_AI_URL || "").trim() || DEEPSEEK_API_URL;
    let timer;
    try {
      const out = await Promise.race([
        fetch(url, {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: "Bearer " + pkey },
          body: JSON.stringify({ model, messages, temperature: 0.1, max_tokens: 2048, response_format: { type: "json_object" }, stream: false }),
        }),
        new Promise((_, reject) => {
          timer = setTimeout(() => reject(new Error("timeout")), 45000);
        }),
      ]);
      clearTimeout(timer);
      if (!out || !out.ok) throw new Error("HTTP " + (out ? out.status : "0"));
      const parsed = parseAiJson(aiResponseText(await out.json()));
      if (parsed) {
        const r = trim(parsed, model);
        if (r.result) return r.result;
        errors.push(r.error);
      } else errors.push(model + ": non-json");
    } catch (e) {
      clearTimeout(timer);
      errors.push("product-ai: " + ((e && (e.message || String(e))) || "unknown"));
    }
  }
  // 2) Workers AI 视觉模型
  if (env.AI && typeof env.AI.run === "function") {
    const models = Array.from(new Set([String(env.PRODUCT_AI_MODEL_CF || "").trim(), ...PRODUCT_AI_MODELS].filter(Boolean)));
    for (const model of models) {
      let timer;
      try {
        const out = await Promise.race([
          env.AI.run(model, { messages, temperature: 0.1, max_tokens: 2048 }),
          new Promise((_, reject) => {
            timer = setTimeout(() => reject(new Error("timeout")), 40000);
          }),
        ]);
        clearTimeout(timer);
        const parsed = parseAiJson(aiResponseText(out));
        if (parsed) {
          const r = trim(parsed, model);
          if (r.result) return r.result;
          errors.push(r.error);
        } else errors.push(model + ": non-json");
      } catch (e) {
        clearTimeout(timer);
        errors.push(model + ": " + ((e && (e.message || String(e))) || "unknown"));
      }
    }
  }
  const err = new Error(errors.join(" | ") || "no vision model");
  err.productAiErrors = errors;
  throw err;
}

export async function handleProductAi(request, env) {
  const hasModel = !!(env.PRODUCT_AI_KEY || (env.AI && typeof env.AI.run === "function"));
  if (!hasModel) throw new HttpError(503, "AI 识别产品信息暂未开启，请稍后再试");
  if (!env.DB) throw new HttpError(503, "服务尚未就绪，请稍后重试");
  const user = await requireAiUser(request, env);
  const body = await readJson(request);
  const images = normalizeProductImages(body.images);
  if (!images.length) throw new HttpError(400, "请至少上传一张产品图片（正面 / 侧面 / 背面）");
  // AI 计费对所有账号（含管理员）一律按规则执行：每天 3 次免费，之后 5 积分/次；不提供免扣
  const unlimited = false;
  const day = replacerAiDay();
  const quotaCtx = { user, unlimited, day, kind: AI_KIND_RECOGNIZE };
  const gate = await reserveAiQuota(env, quotaCtx);
  let ai = null;
  try {
    ai = await callProductVisionModel(env, images);
  } catch (e) {
    ai = null;
  }
  if (!ai) {
    await gate.rollback();
    throw new HttpError(502, "AI 识别产品信息暂时不可用，请稍后再试");
  }
  const paid = await gate.charge();
  return {
    name: ai.name,
    fields: ai.fields,
    model: ai.model,
    source: "ai",
    charged: paid.charged,
    channel: paid.channel,
    quota: await aiUsagePayload(env, quotaCtx),
  };
}

// 把模型返回的「片段替换」列表应用到原文：必须能在原文中唯一定位，找不到或匹配多处则跳过，绝不误改
const REPLACER_FIELD_CANON = (() => {
  const map = {};
  const groups = {
    产品名: ["产品名", "产品名称", "品名", "商品名", "product_name", "product name", "product", "product_title"],
    品牌: ["品牌", "品牌名", "品牌名称", "brand", "brand_name", "brand name", "logo"],
    规格: ["规格", "净含量", "净含量信息", "容量", "spec", "net_content", "net content", "size"],
    核心卖点: ["核心卖点", "卖点", "卖点文案", "卖点词", "selling_point", "selling points", "selling_point_copy", "core_selling_points", "selling points copy", "highlight"],
    包装材质: ["包装材质", "包装", "材质", "material", "package"],
    主色: ["主色", "主色调", "颜色", "color", "colour"],
    目标人群: ["目标人群", "人群", "受众", "audience", "target audience"],
    场景: ["场景", "使用场景", "节日", "scene", "occasion"],
    价格: ["价格", "售价", "price"],
  };
  for (const [canon, names] of Object.entries(groups)) {
    map[canon.toLowerCase()] = canon;
    for (const n of names) map[n.toLowerCase()] = canon;
  }
  return map;
})();
function canonReplacerField(raw) {
  const key = String(raw || "").trim().toLowerCase();
  if (REPLACER_FIELD_CANON[key]) return REPLACER_FIELD_CANON[key];
  for (const [k, v] of Object.entries(REPLACER_FIELD_CANON)) {
    if (key.includes(k)) return v;
  }
  return String(raw || "信息").slice(0, 20);
}
function applyReplacerEdits(prompt, edits) {
  let out = prompt;
  const changes = [];
  for (const ed of edits.slice(0, 60)) {
    const oldText = String((ed && ed.old) || "");
    const newText = String((ed && ed.new) || "");
    if (!oldText || !newText || oldText === newText || oldText.length > 200) continue;
    const first = out.indexOf(oldText);
    if (first === -1) continue;
    const second = out.indexOf(oldText, first + oldText.length);
    const field = canonReplacerField(ed && ed.field);
    if (second !== -1) {
      // 多处出现：只对品牌名、产品名这类旧值允许全部替换（如旧品牌 logo 文案出现多次）；其他字段保守跳过，避免误改正文
      const allowAll = (field === "品牌" || field === "产品名") && oldText.trim().length >= 2;
      if (!allowAll) continue;
      out = out.split(oldText).join(newText);
      changes.push({ field, from: oldText.slice(0, 120), to: newText.slice(0, 120) });
      if (changes.length >= 20) break;
      continue;
    }
    out = out.slice(0, first) + newText + out.slice(first + oldText.length);
    changes.push({ field, from: oldText.slice(0, 120), to: newText.slice(0, 120) });
    if (changes.length >= 20) break;
  }
  return { prompt: out, changes };
}

async function handleSendCode(request, env, scene = "login") {
  if (!env.AUTH_SECRET) throw new HttpError(503, "登录服务尚未配置");
  const body = await readJson(request);
  const email = normalizeEmail(body.email);
  if (!isValidEmail(email)) throw new HttpError(400, "请输入正确的邮箱地址");

  const now = Date.now();
  const ip = request.headers.get("CF-Connecting-IP") || "";
  const last = await env.DB.prepare("SELECT created_at FROM email_codes WHERE email = ? ORDER BY created_at DESC LIMIT 1")
    .bind(email)
    .first();
  if (last && now - last.created_at < CODE_COOLDOWN_MS) throw new HttpError(429, "发送太频繁，请 60 秒后再试");

  const dayAgo = now - 24 * 3600 * 1000;
  const emailCount = await env.DB.prepare("SELECT COUNT(*) AS n FROM email_codes WHERE email = ? AND created_at > ?")
    .bind(email, dayAgo)
    .first();
  if (emailCount && emailCount.n >= EMAIL_DAILY_LIMIT) throw new HttpError(429, "该邮箱今日发送次数已达上限");
  if (ip) {
    const ipCount = await env.DB.prepare("SELECT COUNT(*) AS n FROM email_codes WHERE ip = ? AND created_at > ?")
      .bind(ip, dayAgo)
      .first();
    if (ipCount && ipCount.n >= IP_DAILY_LIMIT) throw new HttpError(429, "当前网络发送次数过多，请稍后再试");
  }

  if (env.ALIYUN_MAIL_DRY_RUN !== "1" && !mailConfigured(env)) {
    throw new HttpError(503, "邮件服务尚未配置，暂无法发送验证码");
  }

  const code = String(crypto.getRandomValues(new Uint32Array(1))[0] % 1000000).padStart(6, "0");
  const codeHash = await hmacSha256Hex(env.AUTH_SECRET, `${scene}:${email}:${code}`);
  await env.DB.batch([
    env.DB.prepare("UPDATE email_codes SET used = 1 WHERE email = ? AND used = 0").bind(email),
    env.DB.prepare(
      "INSERT INTO email_codes (email, code_hash, ip, scene, attempts, used, created_at, expires_at) VALUES (?, ?, ?, ?, 0, 0, ?, ?)",
    ).bind(email, codeHash, ip, scene, now, now + CODE_TTL_MS),
  ]);

  const sent = await sendVerificationEmail(env, email, code, scene);
  if (!sent.ok) {
    await env.DB.prepare("DELETE FROM email_codes WHERE email = ? AND code_hash = ?").bind(email, codeHash).run();
    throw new HttpError(502, sent.error || "验证码发送失败，请稍后重试");
  }
  return { ok: true, expiresIn: Math.floor(CODE_TTL_MS / 1000), cooldown: Math.floor(CODE_COOLDOWN_MS / 1000) };
}

/** 校验邮箱验证码（绑定场景 scene），通过后返回记录但不消费；验证码错误计入尝试次数 */
async function checkEmailCode(env, email, code, scene) {
  const now = Date.now();
  const row = await env.DB.prepare(
    "SELECT id, code_hash, attempts, expires_at FROM email_codes WHERE email = ? AND scene = ? AND used = 0 ORDER BY created_at DESC LIMIT 1",
  )
    .bind(email, scene)
    .first();
  if (!row || row.expires_at < now) throw new HttpError(400, "验证码已过期，请重新获取");
  if (row.attempts >= MAX_CODE_ATTEMPTS) throw new HttpError(429, "验证码尝试次数过多，请重新获取");

  const hash = await hmacSha256Hex(env.AUTH_SECRET, `${scene}:${email}:${code}`);
  if (!safeEqual(hash, row.code_hash)) {
    await env.DB.prepare("UPDATE email_codes SET attempts = attempts + 1 WHERE id = ?").bind(row.id).run();
    throw new HttpError(400, "验证码错误");
  }
  return { row, now };
}

/** 标记验证码已使用（一次性），返回校验时的时间戳 */
async function consumeCheckedCode(env, checked) {
  await env.DB.prepare("UPDATE email_codes SET used = 1 WHERE id = ? AND used = 0").bind(checked.row.id).run();
  return checked.now;
}

async function createSession(env, userId, { revokeAll = false } = {}) {
  const now = Date.now();
  const token = randomToken(32);
  const tokenHash = await sha256Hex(token);
  const statements = [];
  if (revokeAll) statements.push(env.DB.prepare("DELETE FROM sessions WHERE user_id = ?").bind(userId));
  statements.push(
    env.DB.prepare("INSERT INTO sessions (token_hash, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)").bind(
      tokenHash,
      userId,
      now,
      now + SESSION_TTL_MS,
    ),
  );
  statements.push(env.DB.prepare("DELETE FROM sessions WHERE expires_at < ?").bind(now));
  await env.DB.batch(statements);
  return token;
}

async function handleVerify(request, env) {
  if (!env.AUTH_SECRET) throw new HttpError(503, "登录服务尚未配置");
  const body = await readJson(request);
  const email = normalizeEmail(body.email);
  const code = String(body.code == null ? "" : body.code).trim();
  if (!isValidEmail(email)) throw new HttpError(400, "请输入正确的邮箱地址");
  if (!/^\d{6}$/.test(code)) throw new HttpError(400, "请输入 6 位验证码");

  // 先校验验证码再判断账号是否存在，避免未持有验证码的人借此枚举已注册邮箱；
  // 验证码登录仅限已注册账号，新用户必须走「注册」并设置密码（不消耗验证码，便于转到注册页复用）
  const checked = await checkEmailCode(env, email, code, "login");
  const existing = await env.DB.prepare("SELECT id FROM users WHERE email = ?").bind(email).first();
  if (!existing) throw new HttpError(404, "该邮箱尚未注册，请先注册并设置密码");

  await consumeCheckedCode(env, checked);
  const token = await createSession(env, existing.id);
  return { token, user: await loadMe(env, existing.id) };
}

/** 注册：必须验证邮箱并同时设置登录密码；已存在但未设密码的老账号借此补设密码 */
async function handleRegister(request, env) {
  if (!env.AUTH_SECRET) throw new HttpError(503, "登录服务尚未配置");
  const body = await readJson(request);
  const email = normalizeEmail(body.email);
  const code = String(body.code == null ? "" : body.code).trim();
  const password = typeof body.password === "string" ? body.password : "";
  if (!isValidEmail(email)) throw new HttpError(400, "请输入正确的邮箱地址");
  if (!/^\d{6}$/.test(code)) throw new HttpError(400, "请输入 6 位验证码");
  const weak = validatePassword(password);
  if (weak) throw new HttpError(400, weak);

  // 共创计划邀请码：先校验有效性（无效不消耗验证码），新账号注册成功后永久绑定邀请人
  const refCode = normalizeAdvocateCode(body.ref);
  let refProfile = null;
  if (refCode) {
    if (!/^[A-Z0-9]{4,12}$/.test(refCode)) throw new HttpError(400, "邀请码格式不正确");
    refProfile = await env.DB.prepare("SELECT id, user_id, status, code FROM advocate_profiles WHERE code = ?").bind(refCode).first();
    if (!refProfile || refProfile.status !== "active") throw new HttpError(400, "邀请码无效或已停用，请核对后重试");
    const inviterUser = await env.DB.prepare("SELECT email FROM users WHERE id = ?").bind(refProfile.user_id).first();
    if (inviterUser && normalizeEmail(inviterUser.email) === email) throw new HttpError(400, "不能使用自己的邀请码");
  }

  // 先校验验证码（绑定 login 场景）再判断是否已注册，未持有邮箱验证码无法枚举账号
  const checked = await checkEmailCode(env, email, code, "login");
  const existing = await env.DB.prepare("SELECT id, password_hash FROM users WHERE email = ?").bind(email).first();
  if (existing && existing.password_hash) {
    throw new HttpError(409, "该邮箱已注册，请直接登录；忘记密码可通过「忘记密码」重置");
  }

  // 验证码通过后即失效，再写入账号与密码
  const now = await consumeCheckedCode(env, checked);
  const passwordHash = await hashPassword(password);
  let userId;
  if (existing) {
    userId = existing.id;
    await env.DB.prepare("UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?").bind(passwordHash, now, userId).run();
  } else {
    await env.DB.prepare(
      "INSERT INTO users (email, points, forever, password_hash, created_at, updated_at) VALUES (?, 0, 0, ?, ?, ?) ON CONFLICT(email) DO NOTHING",
    )
      .bind(email, passwordHash, now, now)
      .run();
    const user = await env.DB.prepare("SELECT id, password_hash FROM users WHERE email = ?").bind(email).first();
    if (!user || user.password_hash !== passwordHash) {
      throw new HttpError(409, "该邮箱已注册，请直接登录；忘记密码可通过「忘记密码」重置");
    }
    userId = user.id;
  }
  await env.DB.prepare("DELETE FROM auth_attempts WHERE email = ? AND ok = 0").bind(email).run();
  // 邀请绑定仅针对新注册账号；老账号补设密码不补绑，邀请关系一旦建立永久归属
  if (!existing && refProfile) {
    await env.DB.prepare("INSERT OR IGNORE INTO advocate_referrals (inviter_id, invited_user_id, code, created_at) VALUES (?, ?, ?, ?)")
      .bind(refProfile.id, userId, refProfile.code, now)
      .run();
  }

  // 新注册直接签发会话；老账号补设密码后吊销其全部旧会话
  const token = await createSession(env, userId, { revokeAll: !!existing });
  return { token, user: await loadMe(env, userId) };
}

async function checkPasswordThrottle(env, email, ip, now) {
  const since = now - PASSWORD_WINDOW_MS;
  const [byEmail, byIp] = await Promise.all([
    env.DB.prepare(
      "SELECT COUNT(*) AS n FROM auth_attempts WHERE email = ? AND kind = 'password' AND ok = 0 AND created_at > ?",
    )
      .bind(email, since)
      .first(),
    ip
      ? env.DB.prepare(
          "SELECT COUNT(*) AS n FROM auth_attempts WHERE ip = ? AND kind = 'password' AND ok = 0 AND created_at > ?",
        )
          .bind(ip, since)
          .first()
      : Promise.resolve({ n: 0 }),
  ]);
  if ((byEmail && byEmail.n >= PASSWORD_EMAIL_FAIL_LIMIT) || (byIp && byIp.n >= PASSWORD_IP_FAIL_LIMIT)) {
    throw new HttpError(429, "密码尝试次数过多，请 15 分钟后再试，或改用验证码登录");
  }
}

async function recordPasswordAttempt(env, email, ip, ok, now) {
  const statements = [
    env.DB.prepare("INSERT INTO auth_attempts (email, ip, kind, ok, created_at) VALUES (?, ?, 'password', ?, ?)").bind(
      email,
      ip,
      ok ? 1 : 0,
      now,
    ),
    env.DB.prepare("DELETE FROM auth_attempts WHERE created_at < ?").bind(now - 24 * 3600 * 1000),
  ];
  // 成功登录后清除该邮箱的失败计数，避免误伤正常用户
  if (ok) statements.push(env.DB.prepare("DELETE FROM auth_attempts WHERE email = ? AND ok = 0").bind(email));
  await env.DB.batch(statements);
}

async function handlePasswordLogin(request, env) {
  if (!env.AUTH_SECRET) throw new HttpError(503, "登录服务尚未配置");
  const body = await readJson(request);
  const email = normalizeEmail(body.email);
  const password = typeof body.password === "string" ? body.password : "";
  if (!isValidEmail(email)) throw new HttpError(400, "请输入正确的邮箱地址");
  if (!password || password.length > 128) throw new HttpError(400, "请输入密码");

  const now = Date.now();
  const ip = request.headers.get("CF-Connecting-IP") || "";
  await checkPasswordThrottle(env, email, ip, now);

  const row = await env.DB.prepare("SELECT id, password_hash FROM users WHERE email = ?").bind(email).first();
  const stored = row && row.password_hash ? row.password_hash : DUMMY_PASSWORD_HASH;
  const ok = await verifyPassword(password, stored);
  if (!row || !row.password_hash || !ok) {
    await recordPasswordAttempt(env, email, ip, false, now);
    throw new HttpError(401, "邮箱或密码错误；如尚未设置密码，可通过「忘记密码」验证邮箱后设置");
  }

  await recordPasswordAttempt(env, email, ip, true, now);
  const token = await createSession(env, row.id);
  return { token, user: await loadMe(env, row.id) };
}

async function handleResetPassword(request, env) {
  if (!env.AUTH_SECRET) throw new HttpError(503, "登录服务尚未配置");
  const body = await readJson(request);
  const email = normalizeEmail(body.email);
  const code = String(body.code == null ? "" : body.code).trim();
  const password = typeof body.password === "string" ? body.password : "";
  if (!isValidEmail(email)) throw new HttpError(400, "请输入正确的邮箱地址");
  if (!/^\d{6}$/.test(code)) throw new HttpError(400, "请输入 6 位验证码");
  const weak = validatePassword(password);
  if (weak) throw new HttpError(400, weak);

  // 先校验绑定 password 场景的验证码（登录验证码不能用于重置密码）再判断账号是否存在
  const checked = await checkEmailCode(env, email, code, "password");
  const row = await env.DB.prepare("SELECT id FROM users WHERE email = ?").bind(email).first();
  if (!row) throw new HttpError(404, "该邮箱尚未注册，请先注册并设置密码");

  // 验证码通过后即失效，再写入新密码
  const now = await consumeCheckedCode(env, checked);
  const passwordHash = await hashPassword(password);
  await env.DB.batch([
    env.DB.prepare("UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?").bind(passwordHash, now, row.id),
    env.DB.prepare("DELETE FROM auth_attempts WHERE email = ? AND ok = 0").bind(email),
  ]);

  // 重置密码后吊销所有旧会话，并给当前设备签发新会话
  const token = await createSession(env, row.id, { revokeAll: true });
  return { token, user: await loadMe(env, row.id) };
}

async function handleLogout(request, env) {
  const header = request.headers.get("Authorization") || "";
  const m = header.match(/^Bearer\s+([A-Za-z0-9_-]{20,200})$/);
  if (m) {
    const tokenHash = await sha256Hex(m[1]);
    await env.DB.prepare("DELETE FROM sessions WHERE token_hash = ?").bind(tokenHash).run();
  }
  return { ok: true };
}

/* ---------------- 订单 / 支付宝 ---------------- */

function orderView(o) {
  return {
    id: o.id,
    name: o.name,
    price: o.price_cents / 100,
    points: o.points,
    forever: !!o.forever,
    status: o.status,
    paid: o.status === "paid",
    time: formatTime(o.paid_at || o.created_at),
    provider: o.provider || "alipay",
    channel: o.channel || "",
    txStatus: o.tx_status || "",
    txCheckedAt: o.tx_checked_at || "",
    // 仅待支付的一人付订单下发付款入口：支付宝 App 深链 + 官方二维码地址（都不是付款成功依据）
    payUrl: o.status === "pending" && o.provider === "opcpay" ? o.purchase_url || "" : "",
    qr: o.status === "pending" && o.provider === "opcpay" ? o.purchase_qr || "" : "",
    expireTime: o.status === "pending" && o.provider === "opcpay" ? o.purchase_expire || "" : "",
  };
}

async function createOrder(request, env) {
  const { user } = await requireAuth(request, env);
  const body = await readJson(request);
  const planId = String(body.planId || "");
  const sell = await resolveSellPlan(env, planId);
  if (!sell) throw new HttpError(400, "商品不存在");
  if (sell.provider === "opcpay") return createOpcpayOrder(request, env, user, sell, body);

  // ---- 原站内支付宝直连通道（一人付未配置时回退到静态方案，逻辑保持不变）----
  const plan = findPlan(planId);
  if (!plan) throw new HttpError(400, "商品不存在");
  if (!alipayConfigured(env)) throw new HttpError(503, "支付服务尚未配置，暂无法下单");

  // 下单限流：同一账号 10 分钟内最多创建 10 笔订单，避免刷单/滥用
  const now = Date.now();
  const recent = await env.DB.prepare("SELECT COUNT(*) AS n FROM orders WHERE user_id = ? AND created_at > ?")
    .bind(user.id, now - ORDER_WINDOW_MS)
    .first();
  if (recent && recent.n >= ORDER_WINDOW_LIMIT) throw new HttpError(429, "下单过于频繁，请稍后再试");

  const method = body.channel === "wap" ? "alipay.trade.wap.pay" : "alipay.trade.page.pay";
  const orderId =
    "LS" + now.toString(36).toUpperCase() + randomToken(4).replace(/[^A-Za-z0-9]/g, "X").toUpperCase().slice(0, 4);
  const totalAmount = (plan.priceCents / 100).toFixed(2);
  const apiOrigin = String(env.API_ORIGIN || new URL(request.url).origin).replace(/\/+$/, "");

  let payUrl;
  try {
    payUrl = await buildAlipayPayUrl({
      gateway: env.ALIPAY_GATEWAY,
      appId: env.ALIPAY_APP_ID,
      method,
      privateKey: env.ALIPAY_PRIVATE_KEY,
      notifyUrl: `${apiOrigin}/api/pay/alipay/notify`,
      returnUrl: `${apiOrigin}/api/pay/alipay/return`,
      outTradeNo: orderId,
      totalAmount,
      subject: `LunaSol-${plan.name}`,
    });
  } catch (e) {
    console.error("[lunasol] build alipay url failed", (e && e.message) || e);
    throw new HttpError(500, "创建支付订单失败，请稍后重试");
  }

  await env.DB.prepare(
    `INSERT INTO orders (id, user_id, plan_id, name, price_cents, points, forever, status, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, 'pending', ?)`,
  )
    .bind(orderId, user.id, plan.id, plan.name, plan.priceCents, plan.points, plan.forever ? 1 : 0, now)
    .run();
  return { orderId, payUrl };
}

// 下单成功时直接返回与 GET /api/orders/:id 一致的订单视图（含付款入口），前端付款页可立即渲染
function opcpayOrderPayload(order) {
  return {
    ...orderView(order),
    orderId: order.id,
  };
}

// 一人付购买入口：先把业务编号（即 opcpay idempotency_key）、SKU、用户与回跳地址落库，再调用 /purchase
async function createOpcpayOrder(request, env, user, plan, body) {
  const keys = opcpayKeys(env);
  const key = plan.channel === "forever" ? keys.forever : keys.points;
  if (!key) throw new HttpError(503, "支付服务尚未配置，暂无法下单");
  const opUser = opcpayUserId(user.id);
  const now = Date.now();
  const site = String(env.SITE_URL || "").replace(/\/+$/, "");

  const resumeId = String((body && body.orderId) || "").trim();
  let order = null;
  if (resumeId) {
    order = await env.DB.prepare("SELECT * FROM orders WHERE id = ? AND user_id = ?").bind(resumeId, user.id).first();
    if (!order) throw new HttpError(404, "订单不存在");
    if (order.provider !== "opcpay" || order.plan_id !== plan.id || String(order.sku_id || "") !== String(plan.skuId || "")) {
      throw new HttpError(409, "订单信息已变化，请重新下单");
    }
    if (order.status === "paid") return { orderId: order.id, alreadyPaid: true };
    if (order.status !== "pending") throw new HttpError(409, "订单状态已变化，请重新下单");
    if (order.purchase_status === "READY" && order.purchase_url) {
      return opcpayOrderPayload(order);
    }
  }

  if (!order) {
    const recent = await env.DB.prepare("SELECT COUNT(*) AS n FROM orders WHERE user_id = ? AND created_at > ?")
      .bind(user.id, now - ORDER_WINDOW_MS)
      .first();
    if (recent && recent.n >= ORDER_WINDOW_LIMIT) throw new HttpError(429, "下单过于频繁，请稍后再试");
    const orderId =
      "LS" + now.toString(36).toUpperCase() + randomToken(4).replace(/[^A-Za-z0-9]/g, "X").toUpperCase().slice(0, 4);
    const priceCents = Math.round(Number(plan.price || 0) * 100);
    await env.DB.prepare(
      `INSERT INTO orders (id, user_id, plan_id, name, price_cents, points, forever, status, created_at, provider, channel, sku_id, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, 'pending', ?, 'opcpay', ?, ?, ?)`,
    )
      .bind(
        orderId,
        user.id,
        plan.id,
        plan.name,
        priceCents,
        Number(plan.points) || 0,
        plan.forever ? 1 : 0,
        now,
        plan.channel || "points",
        plan.skuId || "",
        now,
      )
      .run();
    order = await env.DB.prepare("SELECT * FROM orders WHERE id = ?").bind(orderId).first();
    if (!order) throw new HttpError(500, "创建订单失败，请稍后重试");
  }

  const callbackURL = /^https:\/\//i.test(site) ? `${site}/me?order=${encodeURIComponent(order.id)}` : "";
  // 同一订单重试时参数完全一致：同一个 user_id / idempotency_key / sku_id / callback_url
  let result;
  try {
    result = await opcpayPurchase(env, key, {
      user_id: opUser,
      idempotency_key: order.id,
      ...(plan.skuId ? { sku_id: plan.skuId } : {}),
      ...(callbackURL ? { callback_url: callbackURL } : {}),
    });
  } catch (e) {
    const retryable = !(e instanceof OpcpayError && e.status >= 400 && e.status < 500 && e.status !== 429);
    await env.DB.prepare("UPDATE orders SET purchase_status = ?, updated_at = ? WHERE id = ? AND user_id = ?")
      .bind(retryable ? "UNKNOWN" : "FAILED", Date.now(), order.id, user.id)
      .run()
      .catch(() => {});
    console.error("[lunasol] opcpay purchase failed", order.id, (e && e.code) || (e && e.message) || e);
    if (retryable) {
      throw new HttpError(502, "创建支付入口超时，请重试", { code: "PURCHASE_RETRY", orderId: order.id });
    }
    throw new HttpError(502, "创建支付入口失败，请稍后重试", { code: "PURCHASE_FAILED", orderId: order.id });
  }

  const pStatus = String((result && result.status) || "UNKNOWN");
  if (pStatus === "READY" && result.purchase_url) {
    await env.DB.prepare(
      "UPDATE orders SET purchase_status = ?, purchase_url = ?, purchase_qr = ?, purchase_expire = ?, updated_at = ? WHERE id = ? AND user_id = ?",
    )
      .bind(
        pStatus,
        String(result.purchase_url).slice(0, 2000),
        String(result.purchase_qr_code || "").slice(0, 2000),
        String(result.expire_time || "").slice(0, 40),
        Date.now(),
        order.id,
        user.id,
      )
      .run();
    return opcpayOrderPayload({
      ...order,
      purchase_status: pStatus,
      purchase_url: String(result.purchase_url),
      purchase_qr: String(result.purchase_qr_code || ""),
      purchase_expire: String(result.expire_time || ""),
    });
  }
  await env.DB.prepare("UPDATE orders SET purchase_status = ?, updated_at = ? WHERE id = ? AND user_id = ?")
    .bind(pStatus, Date.now(), order.id, user.id)
    .run();
  if (pStatus === "FAILED") {
    throw new HttpError(502, (result && result.message) || "创建支付入口失败，请稍后重试", {
      code: "PURCHASE_FAILED",
      orderId: order.id,
    });
  }
  throw new HttpError(502, (result && result.message) || "支付入口确认中，请稍后重试", {
    code: "PURCHASE_RETRY",
    orderId: order.id,
  });
}

// 订单支付状态刷新（一人付）：只认验签后的交易状态；买断还要 access 明确放行才交付
const OPCPAY_TX_MIN_MS = 15000;
async function refreshOpcpayOrder(env, o) {
  const keys = opcpayKeys(env);
  const key = o.channel === "forever" ? keys.forever : keys.points;
  if (!key) return;
  const user = await env.DB.prepare("SELECT id, email, points, forever FROM users WHERE id = ?").bind(o.user_id).first();
  if (!user) return;
  const opUser = opcpayUserId(user.id);
  const now = Date.now();
  let txStatus = o.tx_status || "";
  let txCheckedAt = o.tx_checked_at || "";
  let tradeNo = o.alipay_trade_no || "";
  let caps = null;
  try {
    caps = await opcpayCapabilitiesCached(env, o.channel === "forever" ? "forever" : "points");
  } catch {
    caps = null;
  }
  const canTx = !!(caps && caps.capabilities && caps.capabilities.transaction_query);
  // 购买入口记录、回跳、扫码都不是付款证据；仅在能力开放且距上次查询 ≥15s 时读取最近验签状态
  if (canTx && txStatus !== "PAID" && txStatus !== "REFUNDED" && now - Number(o.tx_fetched_at || 0) >= OPCPAY_TX_MIN_MS) {
    try {
      const tx = await opcpayTransactionQuery(env, key, opUser, o.id);
      txStatus = String(tx.status || "UNKNOWN");
      txCheckedAt = tx.checked_at ? String(tx.checked_at) : "";
      if (tx.trade_no) tradeNo = String(tx.trade_no).slice(0, 64);
      await env.DB.prepare("UPDATE orders SET tx_status = ?, tx_checked_at = ?, alipay_trade_no = ?, tx_fetched_at = ?, updated_at = ? WHERE id = ?")
        .bind(txStatus, txCheckedAt, tradeNo, now, now, o.id)
        .run();
    } catch (e) {
      // 查询失败不能推断为未支付：保留原状态，只记录查询时间避免高频调用
      await env.DB.prepare("UPDATE orders SET tx_fetched_at = ?, updated_at = ? WHERE id = ?")
        .bind(now, now, o.id)
        .run()
        .catch(() => {});
    }
  }
  if (txStatus === "PAID") {
    if (o.channel === "forever") {
      // 买断：只有 decision=ALLOW 且 access_granted=true 才开放永久会员
      let access = null;
      try {
        access = await opcpayAccess(env, key, opUser);
      } catch {
        access = null;
      }
      if (access && access.decision === "ALLOW" && access.access_granted === true) {
        await env.DB.batch([
          env.DB.prepare("UPDATE orders SET status = 'paid', paid_at = ?, updated_at = ? WHERE id = ? AND status = 'pending'").bind(now, now, o.id),
          env.DB.prepare("UPDATE users SET forever = 1, updated_at = ? WHERE id = ? AND forever = 0").bind(now, user.id),
        ]);
        // 共创计划推广返佣：订单支付成功后按统一 50% 记一笔佣金（幂等）
        await recordAdvocateCommission(env, { ...o, status: "paid", paid_at: now });
      }
    } else {
      // 积分包：支付状态只用于订单展示，余额由 /access 实时读取
      await env.DB.prepare("UPDATE orders SET status = 'paid', paid_at = ?, updated_at = ? WHERE id = ? AND status = 'pending'")
        .bind(now, now, o.id)
        .run();
      await recordAdvocateCommission(env, { ...o, status: "paid", paid_at: now });
    }
  } else if (txStatus === "REFUNDED") {
    await env.DB.prepare("UPDATE orders SET status = 'refunded', updated_at = ? WHERE id = ? AND status IN ('paid','pending')")
      .bind(now, o.id)
      .run();
    // 订单退款：待结算佣金作废；已结算佣金生成负向扣回，下期结算冲抵
    await clawbackAdvocateCommission(env, o.id);
  }
}

async function getOrder(request, env, orderId) {
  const { user } = await requireAuth(request, env);
  let o = await env.DB.prepare("SELECT * FROM orders WHERE id = ? AND user_id = ?").bind(orderId, user.id).first();
  if (!o) throw new HttpError(404, "订单不存在");
  if (o.provider === "opcpay" && o.status === "pending") {
    try {
      await refreshOpcpayOrder(env, o);
    } catch (e) {
      console.error("[lunasol] opcpay order refresh failed", o.id, (e && e.code) || (e && e.message) || e);
    }
    const fresh = await env.DB.prepare("SELECT * FROM orders WHERE id = ?").bind(orderId).first();
    if (fresh) o = fresh;
  }
  return orderView(o);
}

async function handleAlipayNotify(request, env, text) {
  if (!alipayConfigured(env)) {
    console.error("[lunasol] alipay notify: not configured");
    return text("failure", 503);
  }
  const params = {};
  for (const [k, v] of new URLSearchParams(await request.text())) params[k] = v;

  const valid = await verifyAlipayNotifySign(params, env.ALIPAY_PUBLIC_KEY);
  if (!valid) {
    console.error("[lunasol] alipay notify: bad sign", params.out_trade_no || "");
    return text("failure", 400);
  }
  if (String(params.app_id || "") !== String(env.ALIPAY_APP_ID)) {
    console.error("[lunasol] alipay notify: app_id mismatch");
    return text("failure", 400);
  }
  if (env.ALIPAY_SELLER_ID && params.seller_id !== env.ALIPAY_SELLER_ID) {
    console.error("[lunasol] alipay notify: seller_id mismatch");
    return text("failure", 400);
  }

  const orderId = String(params.out_trade_no || "");
  const order = await env.DB.prepare("SELECT * FROM orders WHERE id = ?").bind(orderId).first();
  if (!order) {
    console.error("[lunasol] alipay notify: order not found", orderId);
    return text("failure", 404);
  }
  const cents = yuanToCents(params.total_amount);
  if (cents === null || cents !== order.price_cents) {
    console.error("[lunasol] alipay notify: amount mismatch", orderId, params.total_amount);
    return text("failure", 400);
  }

  const status = String(params.trade_status || "");
  const now = Date.now();

  if (status === "TRADE_SUCCESS" || status === "TRADE_FINISHED") {
    if (order.status === "paid") return text("success");
    const token = crypto.randomUUID();
    const tradeNo = String(params.trade_no || "").slice(0, 64);
    const results = await env.DB.batch([
      env.DB.prepare(
        "UPDATE orders SET status = 'paid', paid_at = ?, alipay_trade_no = ?, fulfill_token = ? WHERE id = ? AND status = 'pending' AND price_cents = ?",
      ).bind(now, tradeNo, token, orderId, order.price_cents),
      env.DB.prepare(
        `UPDATE users SET
           points = points + (SELECT points FROM orders WHERE id = ? AND fulfill_token = ? AND status = 'paid'),
           forever = CASE WHEN EXISTS (SELECT 1 FROM orders WHERE id = ? AND fulfill_token = ? AND status = 'paid' AND forever = 1) THEN 1 ELSE forever END,
           updated_at = ?
         WHERE id = (SELECT user_id FROM orders WHERE id = ? AND fulfill_token = ? AND status = 'paid')`,
      ).bind(orderId, token, orderId, token, now, orderId, token),
    ]);
    const changed = results[0] && results[0].meta ? results[0].meta.changes : 0;
    if (!changed) {
      const fresh = await env.DB.prepare("SELECT status FROM orders WHERE id = ?").bind(orderId).first();
      if (fresh && fresh.status === "paid") return text("success");
      console.error("[lunasol] alipay notify: order not pending", orderId, fresh && fresh.status);
      return text("failure", 409);
    }
    console.log("[lunasol] alipay paid", orderId, order.price_cents, order.plan_id);
    try {
      await recordAdvocateCommission(env, { ...order, status: "paid", paid_at: now });
    } catch (e) {
      console.error("[lunasol] advocate commission failed", orderId, (e && e.message) || e);
    }
    return text("success");
  }

  if (status === "TRADE_CLOSED") {
    await env.DB.prepare("UPDATE orders SET status = 'closed' WHERE id = ? AND status = 'pending'").bind(orderId).run();
    return text("success");
  }
  return text("success");
}

function alipayReturnUrl(url, env) {
  const out = String(url.searchParams.get("out_trade_no") || "");
  const site = String(env.SITE_URL || "https://solyoung-ai.github.io/lunasol").replace(/\/+$/, "");
  const safe = /^[A-Za-z0-9_-]{1,64}$/.test(out) ? out : "";
  return `${site}/me${safe ? `?order=${encodeURIComponent(safe)}` : ""}`;
}

/* ---------------- 兑换码：管理员生成，用户在定价页兑换积分 / 永久会员 ---------------- */

const REDEEM_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
const REDEEM_MAX_BATCH = 100;
const REDEEM_MAX_POINTS = 1000000;
const REDEEM_CODE_RE = /^LS[A-Z0-9]{12}$/;

// 规范化：大写、去掉分隔符与空格；仅输入 12 位主体时自动补 LS 前缀
function normalizeRedeemCode(raw) {
  let s = String(raw == null ? "" : raw).toUpperCase().replace(/[^A-Z0-9]/g, "");
  if (s.length === 12) s = "LS" + s;
  return s;
}
// 展示格式：LS-XXXX-XXXX-XXXX
function formatRedeemCode(code) {
  const s = normalizeRedeemCode(code);
  const body = s.startsWith("LS") ? s.slice(2) : s;
  const parts = body.match(/.{1,4}/g) || [];
  return ["LS", ...parts].join("-");
}
function randomRedeemCode() {
  const bytes = new Uint8Array(12);
  crypto.getRandomValues(bytes);
  let out = "LS";
  for (let i = 0; i < 12; i++) out += REDEEM_ALPHABET[bytes[i] % REDEEM_ALPHABET.length];
  return out;
}
function redeemCodeView(row) {
  return {
    id: row.id,
    code: row.code,
    displayCode: formatRedeemCode(row.code),
    kind: row.kind,
    points: row.points || 0,
    status: row.status,
    note: row.note || "",
    createdBy: row.created_by || "",
    createdAt: row.created_at,
    usedBy: row.used_by || null,
    usedAt: row.used_at || null,
    usedByEmail: row.used_by_email || "",
    usedByNickname: row.used_by_nickname || "",
  };
}

// 用户在定价页兑换：同一 D1 batch 内标记已用 + 发放权益；used_token 保证只本次成功的那次发放，重复/并发请求不会二次到账
async function redeemCode(request, env) {
  const { user } = await requireAuth(request, env);
  const body = await readJson(request);
  const code = normalizeRedeemCode(body.code);
  if (!code) throw new HttpError(400, "请输入兑换码");
  if (!REDEEM_CODE_RE.test(code)) throw new HttpError(400, "兑换码格式不正确，应为 LS-XXXX-XXXX-XXXX");
  const row = await env.DB.prepare("SELECT * FROM redeem_codes WHERE code = ?").bind(code).first();
  if (!row) throw new HttpError(400, "兑换码不存在，请核对后重试");
  if (row.status === "used") throw new HttpError(409, "该兑换码已被使用");
  if (row.status !== "active") throw new HttpError(400, "该兑换码已作废");
  // 已是永久会员再兑永久码会白白消耗兑换码：提示且不消耗
  if (row.kind === "forever" && user.forever) throw new HttpError(409, "你已是永久会员，无需兑换此码");
  const now = Date.now();
  const token = crypto.randomUUID();
  const results = await env.DB.batch([
    env.DB.prepare("UPDATE redeem_codes SET status = 'used', used_by = ?, used_at = ?, used_token = ? WHERE id = ? AND status = 'active'").bind(
      user.id,
      now,
      token,
      row.id,
    ),
    row.kind === "forever"
      ? env.DB.prepare(
          `UPDATE users SET forever = 1, updated_at = ? WHERE id = ?
             AND EXISTS (SELECT 1 FROM redeem_codes WHERE id = ? AND used_by = ? AND used_token = ? AND status = 'used' AND kind = 'forever')`,
        ).bind(now, user.id, row.id, user.id, token)
      : env.DB.prepare(
          `UPDATE users SET points = points + COALESCE((SELECT points FROM redeem_codes WHERE id = ? AND used_by = ? AND used_token = ? AND status = 'used' AND kind = 'points'), 0), updated_at = ?
             WHERE id = ? AND EXISTS (SELECT 1 FROM redeem_codes WHERE id = ? AND used_by = ? AND used_token = ? AND status = 'used' AND kind = 'points')`,
        ).bind(row.id, user.id, token, now, user.id, row.id, user.id, token),
  ]);
  const changed = results && results[0] && results[0].meta ? Number(results[0].meta.changes || 0) : 0;
  if (!changed) {
    const fresh = await env.DB.prepare("SELECT status FROM redeem_codes WHERE id = ?").bind(row.id).first();
    throw new HttpError(409, fresh && fresh.status === "used" ? "该兑换码已被使用" : "兑换失败，请稍后重试");
  }
  return {
    ok: true,
    kind: row.kind,
    points: row.kind === "points" ? Number(row.points) || 0 : 0,
    user: await loadMe(env, user.id),
  };
}

async function adminListRedeemCodes(env) {
  const [rows, summary] = await Promise.all([
    env.DB.prepare(
      `SELECT r.*, u.email AS used_by_email, u.nickname AS used_by_nickname
       FROM redeem_codes r LEFT JOIN users u ON u.id = r.used_by
       ORDER BY r.id DESC LIMIT 500`,
    ).all(),
    env.DB.prepare(
      `SELECT COUNT(*) AS total,
         COALESCE(SUM(CASE WHEN status = 'active' THEN 1 ELSE 0 END), 0) AS active,
         COALESCE(SUM(CASE WHEN status = 'used' THEN 1 ELSE 0 END), 0) AS used,
         COALESCE(SUM(CASE WHEN status = 'disabled' THEN 1 ELSE 0 END), 0) AS disabled
       FROM redeem_codes`,
    ).first(),
  ]);
  const s = summary || {};
  return {
    codes: (rows.results || []).map(redeemCodeView),
    summary: {
      total: Number(s.total || 0),
      active: Number(s.active || 0),
      used: Number(s.used || 0),
      disabled: Number(s.disabled || 0),
    },
  };
}

async function adminCreateRedeemCodes(request, env, adminEmail) {
  const body = await readJson(request);
  const kind = body.kind === "forever" ? "forever" : body.kind === "points" ? "points" : "";
  if (!kind) throw new HttpError(400, "请选择兑换码类型（积分 / 永久会员）");
  let points = 0;
  if (kind === "points") {
    points = Number(body.points);
    if (!Number.isInteger(points) || points < 1 || points > REDEEM_MAX_POINTS) {
      throw new HttpError(400, `积分数量需为 1–${REDEEM_MAX_POINTS} 的整数`);
    }
  }
  const count = body.count == null || body.count === "" ? 1 : Number(body.count);
  if (!Number.isInteger(count) || count < 1 || count > REDEEM_MAX_BATCH) {
    throw new HttpError(400, `单次生成数量需为 1–${REDEEM_MAX_BATCH} 的整数`);
  }
  const note = cleanProductText(body.note, 100);
  const now = Date.now();
  const created = [];
  for (let i = 0; i < count; i++) {
    let ok = "";
    for (let attempt = 0; attempt < 10; attempt++) {
      const cand = randomRedeemCode();
      const exists = await env.DB.prepare("SELECT id FROM redeem_codes WHERE code = ?").bind(cand).first();
      if (exists) continue;
      const res = await env.DB.prepare(
        "INSERT OR IGNORE INTO redeem_codes (code, kind, points, status, note, created_by, created_at) VALUES (?, ?, ?, 'active', ?, ?, ?)",
      )
        .bind(cand, kind, points, note, adminEmail || "", now + i)
        .run();
      if (res && res.meta && Number(res.meta.changes || 0) > 0) {
        ok = cand;
        break;
      }
    }
    if (!ok) throw new HttpError(500, "兑换码生成失败，请重试");
    created.push(formatRedeemCode(ok));
  }
  return { ok: true, created };
}

async function adminUpdateRedeemCode(request, env, idParam) {
  const id = Number(idParam) || 0;
  const row = await env.DB.prepare("SELECT * FROM redeem_codes WHERE id = ?").bind(id).first();
  if (!row) throw new HttpError(404, "兑换码不存在");
  const body = await readJson(request);
  const status = body.status;
  if (!["active", "disabled"].includes(status)) throw new HttpError(400, "状态不正确");
  if (row.status === "used") throw new HttpError(409, "已使用的兑换码不可修改");
  await env.DB.prepare("UPDATE redeem_codes SET status = ? WHERE id = ? AND status != 'used'").bind(status, id).run();
  return { ok: true };
}

/* ---------------- 共创计划（Advocate Program）：邀请返佣 ---------------- */

// 共创计划统一单一档位：50% 返佣（level 字段保留为 1 兼容旧数据）
const ADVOCATE_RATE = 50;
const ADVOCATE_LEVELS = [
  {
    level: 1,
    key: "partner",
    name: "共创伙伴",
    rate: 50,
    threshold: 0,
    benefits: ["专属邀请链接 + 邀请码（6 位）", "50% 返佣（订单实付金额）", "专属数据看板与佣金/结算明细"],
  },
];
// 入驻表单可选的推广渠道（多选）；「其他」时填写补充说明
const ADVOCATE_CHANNEL_OPTIONS = ["小红书", "抖音", "视频号", "微信公众号", "B 站", "微博", "知乎", "微信群 / 朋友圈", "电商商家 / 社群", "其他"];
const ADVOCATE_AUDIENCE_OPTIONS = ["1 万以下", "1–5 万", "5–10 万", "10–50 万", "50 万以上", "不确定"];
const ADVOCATE_CODE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
const ADVOCATE_CODE_RE = /^[A-Z0-9]{4,12}$/;

function advocateLevelOf(level) {
  return ADVOCATE_LEVELS[0]; // 单一档位：一律 50%
}
function advocateLevelsView() {
  return ADVOCATE_LEVELS.map((x) => ({ ...x, benefits: [...x.benefits] }));
}
function normalizeAdvocateCode(raw) {
  return String(raw == null ? "" : raw).trim().toUpperCase().replace(/[^A-Z0-9]/g, "");
}
function randomAdvocateCode() {
  const bytes = new Uint8Array(6);
  crypto.getRandomValues(bytes);
  let out = "";
  for (let i = 0; i < 6; i++) out += ADVOCATE_CODE_ALPHABET[bytes[i] % ADVOCATE_CODE_ALPHABET.length];
  return out;
}
async function generateAdvocateCode(env) {
  for (let i = 0; i < 12; i++) {
    const code = randomAdvocateCode();
    const hit = await env.DB.prepare("SELECT id FROM advocate_profiles WHERE code = ?").bind(code).first();
    if (!hit) return code;
  }
  throw new HttpError(500, "邀请码生成失败，请稍后重试");
}
// 被邀请用户展示脱敏：有昵称显示昵称，否则显示脱敏邮箱
function advocateBuyerLabel(row) {
  if (row && row.nickname) return String(row.nickname);
  const s = String((row && row.email) || "");
  const at = s.indexOf("@");
  if (at <= 0) return s ? s.slice(0, 1) + "***" : "";
  return s.slice(0, 1) + "***" + s.slice(at);
}

// 有效成交用户：通过邀请码注册且产生至少一笔已支付订单（退款不计）
async function advocateEffectiveCount(env, profileId) {
  const r = await env.DB.prepare(
    `SELECT COUNT(DISTINCT r.invited_user_id) AS n FROM advocate_referrals r
     WHERE r.inviter_id = ? AND EXISTS (SELECT 1 FROM orders o WHERE o.user_id = r.invited_user_id AND o.status = 'paid')`,
  )
    .bind(profileId)
    .first();
  return Number((r && r.n) || 0);
}
// 统一 50% 档位后不再有等级升降：保留函数以兼容旧调用（仅返回 1）
async function syncAdvocateLevel(env, profile) {
  return 1;
}

// 订单支付成功后记一笔返佣：按统一 50% 比例、订单实付金额计算；同一订单只记一次
async function recordAdvocateCommission(env, order) {
  if (!order || order.status !== "paid" || !order.id || !order.user_id) return;
  const ref = await env.DB.prepare(
    `SELECT r.inviter_id AS inviter_id, p.level AS level, p.status AS status
     FROM advocate_referrals r JOIN advocate_profiles p ON p.id = r.inviter_id
     WHERE r.invited_user_id = ?`,
  )
    .bind(order.user_id)
    .first();
  // 被邀请人未绑定邀请人，或邀请人已被冻结/取消资格：不产生新佣金
  if (!ref || ref.status !== "active") return;
  const orderAmount = Math.max(0, Number(order.price_cents) || 0);
  const amount = Math.floor((orderAmount * ADVOCATE_RATE) / 100);
  if (amount <= 0) return;
  const paidAt = Number(order.paid_at) || Date.now();
  await env.DB.prepare(
    `INSERT OR IGNORE INTO advocate_commissions (inviter_id, buyer_id, order_id, kind, order_name, order_amount, rate, amount, status, created_at, updated_at)
     VALUES (?, ?, ?, 'order', ?, ?, ?, ?, 'pending', ?, ?)`,
  )
    .bind(ref.inviter_id, order.user_id, order.id, String(order.name || ""), orderAmount, ADVOCATE_RATE, amount, paidAt, Date.now())
    .run();
}

// 订单退款：待结算佣金作废；已结算佣金生成负向扣回（在下期结算时冲抵）
async function clawbackAdvocateCommission(env, orderId) {
  if (!orderId) return;
  const c = await env.DB.prepare("SELECT * FROM advocate_commissions WHERE order_id = ? AND kind = 'order'").bind(orderId).first();
  if (!c) return;
  const now = Date.now();
  if (c.status === "pending") {
    await env.DB.prepare("UPDATE advocate_commissions SET status = 'void', note = ?, updated_at = ? WHERE id = ? AND status = 'pending'")
      .bind("订单已退款，佣金作废", now, c.id)
      .run();
    return;
  }
  if (c.status === "settled") {
    const tag = "clawback:" + orderId;
    const ex = await env.DB.prepare("SELECT id FROM advocate_commissions WHERE inviter_id = ? AND kind = 'clawback' AND note = ?").bind(c.inviter_id, tag).first();
    if (ex) return;
    await env.DB.prepare(
      `INSERT INTO advocate_commissions (inviter_id, buyer_id, order_id, kind, order_name, order_amount, rate, amount, status, note, created_at, updated_at)
       VALUES (?, ?, NULL, 'clawback', ?, ?, ?, ?, 'pending', ?, ?, ?)`,
    )
      .bind(c.inviter_id, c.buyer_id, "退款扣回 · " + (c.order_name || ""), c.order_amount, c.rate, -c.amount, tag, now, now)
      .run();
  }
}

// 入驻/修改资料字段校验（全量提交）
function validateAdvocateFields(body) {
  const b = body || {};
  const realName = cleanProductText(b.realName, 30);
  if (!realName) throw new HttpError(400, "请填写姓名");
  const contactEmail = normalizeEmail(b.contactEmail || "");
  if (!isValidEmail(contactEmail)) throw new HttpError(400, "请填写正确的联系邮箱");
  const contactPhone = cleanProductText(b.contactPhone, 20);
  if (contactPhone && !/^[0-9+\-\s()]{5,20}$/.test(contactPhone)) throw new HttpError(400, "手机号格式不正确");
  const contactWechat = cleanProductText(b.contactWechat, 40);
  if (!contactPhone && !contactWechat) throw new HttpError(400, "手机号和微信号至少填写一项，便于结算联系");
  // 推广渠道（多选数组），兼容旧的单个 channel 字符串
  let channels = [];
  if (Array.isArray(b.channels)) channels = b.channels;
  else if (typeof b.channels === "string" && b.channels.trim()) {
    try {
      const parsed = JSON.parse(b.channels);
      channels = Array.isArray(parsed) ? parsed : [];
    } catch {
      channels = [b.channels];
    }
  }
  channels = Array.from(new Set(channels.map((x) => cleanProductText(x, 20)).filter(Boolean))).slice(0, 12);
  for (const c of channels) {
    if (!ADVOCATE_CHANNEL_OPTIONS.includes(c)) throw new HttpError(400, "推广渠道选项不正确");
  }
  if (!channels.length) throw new HttpError(400, "请选择至少一个推广渠道");
  const audienceSize = cleanProductText(b.audienceSize, 20);
  if (!ADVOCATE_AUDIENCE_OPTIONS.includes(audienceSize)) throw new HttpError(400, "请选择粉丝 / 私域量级");
  const platformAccount = cleanProductText(b.platformAccount, 200);
  if (!platformAccount) throw new HttpError(400, "请填写主要平台账号或主页链接");
  const promoStyle = cleanProductText(b.promoStyle, 200);
  if (!promoStyle) throw new HttpError(400, "请填写你的推广方式");
  const channelOther = cleanProductText(b.channelOther, 200);
  if (channels.includes("其他") && !channelOther) throw new HttpError(400, "选择「其他」渠道时请补充说明");
  const bio = cleanProductText(b.bio, 300);
  const channel = channels.join("、");
  const alipayAccount = cleanProductText(b.alipayAccount, 60);
  if (alipayAccount.length < 2) throw new HttpError(400, "请填写支付宝账号");
  const alipayName = cleanProductText(b.alipayName, 30);
  if (!alipayName) throw new HttpError(400, "请填写支付宝收款人姓名");
  const qrRaw = b.alipayQr == null ? "" : String(b.alipayQr).trim();
  const alipayQr = qrRaw ? validateImageUrl(qrRaw, "收款二维码") : "";
  return { realName, contactEmail, contactPhone, contactWechat, channel, channels, audienceSize, platformAccount, promoStyle, channelOther, bio, alipayAccount, alipayName, alipayQr };
}

function parseJsonArray(raw) {
  try {
    const arr = JSON.parse(raw || "[]");
    return Array.isArray(arr) ? arr.filter(Boolean).map(String) : [];
  } catch {
    return [];
  }
}
function advocateProfileView(p) {
  return {
    id: p.id,
    code: p.code,
    level: 1,
    key: ADVOCATE_LEVELS[0].key,
    levelName: ADVOCATE_LEVELS[0].name,
    rate: ADVOCATE_RATE,
    status: p.status,
    realName: p.real_name || "",
    contactEmail: p.contact_email || "",
    contactPhone: p.contact_phone || "",
    contactWechat: p.contact_wechat || "",
    channel: p.channel || "",
    channels: parseJsonArray(p.channels),
    audienceSize: p.audience_size || "",
    platformAccount: p.platform_account || "",
    promoStyle: p.promo_style || "",
    channelOther: p.channel_other || "",
    bio: p.bio || "",
    alipayAccount: p.alipay_account || "",
    alipayName: p.alipay_name || "",
    alipayQr: p.alipay_qr || "",
    joinedAt: p.joined_at,
  };
}

async function loadAdvocatePayload(env, userId) {
  const profile = await env.DB.prepare("SELECT * FROM advocate_profiles WHERE user_id = ?").bind(userId).first();
  if (!profile) return { joined: false, levels: advocateLevelsView(), options: { channels: [...ADVOCATE_CHANNEL_OPTIONS], audiences: [...ADVOCATE_AUDIENCE_OPTIONS] } };
  if (profile.status === "active") profile.level = await syncAdvocateLevel(env, profile);
  const [referralsRes, commissionsRes, settlementsRes, cnt, sums] = await Promise.all([
    env.DB.prepare(
      `SELECT r.created_at AS created_at, u.email AS email, u.nickname AS nickname,
         EXISTS (SELECT 1 FROM orders o WHERE o.user_id = r.invited_user_id AND o.status = 'paid') AS effective
       FROM advocate_referrals r JOIN users u ON u.id = r.invited_user_id
       WHERE r.inviter_id = ? ORDER BY r.created_at DESC, r.id DESC LIMIT 200`,
    )
      .bind(profile.id)
      .all(),
    env.DB.prepare(
      `SELECT c.*, u.email AS buyer_email, u.nickname AS buyer_nickname
       FROM advocate_commissions c LEFT JOIN users u ON u.id = c.buyer_id
       WHERE c.inviter_id = ? ORDER BY c.created_at DESC, c.id DESC LIMIT 200`,
    )
      .bind(profile.id)
      .all(),
    env.DB.prepare("SELECT * FROM advocate_settlements WHERE inviter_id = ? ORDER BY month DESC, id DESC LIMIT 36").bind(profile.id).all(),
    env.DB.prepare(
      `SELECT COUNT(*) AS invited,
         COALESCE(SUM(CASE WHEN EXISTS (SELECT 1 FROM orders o WHERE o.user_id = r.invited_user_id AND o.status = 'paid') THEN 1 ELSE 0 END), 0) AS effective
       FROM advocate_referrals r WHERE r.inviter_id = ?`,
    )
      .bind(profile.id)
      .first(),
    env.DB.prepare(
      `SELECT COALESCE(SUM(CASE WHEN status = 'pending' THEN amount ELSE 0 END), 0) AS pending,
         COALESCE(SUM(CASE WHEN status = 'settled' THEN amount ELSE 0 END), 0) AS settled
       FROM advocate_commissions WHERE inviter_id = ?`,
    )
      .bind(profile.id)
      .first(),
  ]);
  return {
    joined: true,
    levels: advocateLevelsView(),
    options: { channels: [...ADVOCATE_CHANNEL_OPTIONS], audiences: [...ADVOCATE_AUDIENCE_OPTIONS] },
    profile: advocateProfileView(profile),
    stats: {
      invited: Number((cnt && cnt.invited) || 0),
      effective: Number((cnt && cnt.effective) || 0),
      pendingCents: Number((sums && sums.pending) || 0),
      settledCents: Number((sums && sums.settled) || 0),
    },
    referrals: (referralsRes.results || []).map((r) => ({
      user: advocateBuyerLabel({ email: r.email, nickname: r.nickname }),
      joinedAt: r.created_at,
      effective: !!r.effective,
    })),
    commissions: (commissionsRes.results || []).map((c) => ({
      id: c.id,
      time: c.created_at,
      buyer: advocateBuyerLabel({ email: c.buyer_email, nickname: c.buyer_nickname }),
      kind: c.kind,
      orderName: c.order_name || "",
      orderAmountCents: c.order_amount || 0,
      rate: c.rate || 0,
      amountCents: c.amount || 0,
      status: c.status,
      note: c.note || "",
    })),
    settlements: (settlementsRes.results || []).map((s) => ({
      id: s.id,
      month: s.month,
      amountCents: s.amount || 0,
      orderCount: s.order_count || 0,
      status: s.status,
      paidAt: s.paid_at || null,
      note: s.note || "",
      createdAt: s.created_at,
    })),
  };
}

async function advocateDashboard(request, env) {
  const { user } = await requireAuth(request, env);
  return await loadAdvocatePayload(env, user.id);
}

async function advocateCheckCode(env, url) {
  const code = normalizeAdvocateCode(url.searchParams.get("code"));
  if (!ADVOCATE_CODE_RE.test(code)) return { valid: false, code };
  const p = await env.DB.prepare("SELECT id, status FROM advocate_profiles WHERE code = ?").bind(code).first();
  return { valid: !!(p && p.status === "active"), code };
}

async function advocateJoin(request, env) {
  const { user } = await requireAuth(request, env);
  const exists = await env.DB.prepare("SELECT id FROM advocate_profiles WHERE user_id = ?").bind(user.id).first();
  if (exists) throw new HttpError(409, "你已加入共创计划");
  const body = await readJson(request);
  const f = validateAdvocateFields(body);
  const now = Date.now();
  const code = await generateAdvocateCode(env);
  await env.DB.prepare(
    `INSERT INTO advocate_profiles (user_id, code, level, status, real_name, contact_email, contact_phone, contact_wechat, channel, channels, audience_size, platform_account, promo_style, channel_other, bio, alipay_account, alipay_name, alipay_qr, joined_at, updated_at)
     VALUES (?, ?, 1, 'active', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  )
    .bind(
      user.id,
      code,
      f.realName,
      f.contactEmail,
      f.contactPhone,
      f.contactWechat,
      f.channel,
      JSON.stringify(f.channels),
      f.audienceSize,
      f.platformAccount,
      f.promoStyle,
      f.channelOther,
      f.bio,
      f.alipayAccount,
      f.alipayName,
      f.alipayQr,
      now,
      now,
    )
    .run();
  return await loadAdvocatePayload(env, user.id);
}

async function advocateUpdate(request, env) {
  const { user } = await requireAuth(request, env);
  const profile = await env.DB.prepare("SELECT * FROM advocate_profiles WHERE user_id = ?").bind(user.id).first();
  if (!profile) throw new HttpError(404, "你尚未加入共创计划");
  const body = await readJson(request);
  const f = validateAdvocateFields(body);
  await env.DB.prepare(
    `UPDATE advocate_profiles SET real_name = ?, contact_email = ?, contact_phone = ?, contact_wechat = ?, channel = ?, channels = ?,
       audience_size = ?, platform_account = ?, promo_style = ?, channel_other = ?, bio = ?,
       alipay_account = ?, alipay_name = ?, alipay_qr = ?, updated_at = ? WHERE id = ?`,
  )
    .bind(
      f.realName,
      f.contactEmail,
      f.contactPhone,
      f.contactWechat,
      f.channel,
      JSON.stringify(f.channels),
      f.audienceSize,
      f.platformAccount,
      f.promoStyle,
      f.channelOther,
      f.bio,
      f.alipayAccount,
      f.alipayName,
      f.alipayQr,
      Date.now(),
      profile.id,
    )
    .run();
  return await loadAdvocatePayload(env, user.id);
}

/* ---- 后台：共创计划管理 ---- */

async function adminListAdvocates(env) {
  const [profilesRes, refRes, commRes] = await Promise.all([
    env.DB.prepare(
      `SELECT p.*, u.email AS user_email, u.nickname AS user_nickname
       FROM advocate_profiles p JOIN users u ON u.id = p.user_id ORDER BY p.id DESC`,
    ).all(),
    env.DB.prepare(
      `SELECT r.inviter_id AS inviter_id, COUNT(*) AS invited,
         COALESCE(SUM(CASE WHEN EXISTS (SELECT 1 FROM orders o WHERE o.user_id = r.invited_user_id AND o.status = 'paid') THEN 1 ELSE 0 END), 0) AS effective
       FROM advocate_referrals r GROUP BY r.inviter_id`,
    ).all(),
    env.DB.prepare(
      `SELECT inviter_id,
         COALESCE(SUM(CASE WHEN status = 'pending' THEN amount ELSE 0 END), 0) AS pending,
         COALESCE(SUM(CASE WHEN status = 'settled' THEN amount ELSE 0 END), 0) AS settled
       FROM advocate_commissions GROUP BY inviter_id`,
    ).all(),
  ]);
  const refMap = new Map((refRes.results || []).map((r) => [r.inviter_id, r]));
  const commMap = new Map((commRes.results || []).map((r) => [r.inviter_id, r]));
  const advocates = (profilesRes.results || []).map((p) => {
    const lv = advocateLevelOf(p.level);
    const ref = refMap.get(p.id) || {};
    const cm = commMap.get(p.id) || {};
    return {
      id: p.id,
      userId: p.user_id,
      email: p.user_email,
      nickname: p.user_nickname || "",
      code: p.code,
      level: lv.level,
      levelKey: lv.key,
      levelName: lv.name,
      rate: lv.rate,
      status: p.status,
      realName: p.real_name || "",
      contactEmail: p.contact_email || "",
      contactPhone: p.contact_phone || "",
      contactWechat: p.contact_wechat || "",
      channel: p.channel || "",
      channels: parseJsonArray(p.channels),
      audienceSize: p.audience_size || "",
      platformAccount: p.platform_account || "",
      promoStyle: p.promo_style || "",
      channelOther: p.channel_other || "",
      bio: p.bio || "",
      alipayAccount: p.alipay_account || "",
      alipayName: p.alipay_name || "",
      alipayQr: p.alipay_qr || "",
      adminNote: p.admin_note || "",
      joinedAt: p.joined_at,
      stats: {
        invited: Number(ref.invited || 0),
        effective: Number(ref.effective || 0),
        pendingCents: Number(cm.pending || 0),
        settledCents: Number(cm.settled || 0),
      },
    };
  });
  const summary = {
    total: advocates.length,
    active: advocates.filter((a) => a.status === "active").length,
    effectiveUsers: advocates.reduce((s, a) => s + a.stats.effective, 0),
    pendingCents: advocates.reduce((s, a) => s + a.stats.pendingCents, 0),
    settledCents: advocates.reduce((s, a) => s + a.stats.settledCents, 0),
  };
  return { advocates, summary, levels: advocateLevelsView() };
}

async function adminListAdvocateCommissions(env) {
  const res = await env.DB.prepare(
    `SELECT c.*, p.code AS inviter_code, p.real_name AS inviter_name, iu.email AS inviter_email, iu.nickname AS inviter_nickname,
       u.email AS buyer_email, u.nickname AS buyer_nickname
     FROM advocate_commissions c
     JOIN advocate_profiles p ON p.id = c.inviter_id
     LEFT JOIN users iu ON iu.id = p.user_id
     LEFT JOIN users u ON u.id = c.buyer_id
     ORDER BY c.created_at DESC, c.id DESC LIMIT 300`,
  ).all();
  return {
    commissions: (res.results || []).map((c) => ({
      id: c.id,
      time: c.created_at,
      inviterId: c.inviter_id,
      inviterName: c.inviter_name || "",
      inviterEmail: c.inviter_email || "",
      inviterNickname: c.inviter_nickname || "",
      inviterCode: c.inviter_code || "",
      buyer: advocateBuyerLabel({ email: c.buyer_email, nickname: c.buyer_nickname }),
      kind: c.kind,
      orderId: c.order_id || "",
      orderName: c.order_name || "",
      orderAmountCents: c.order_amount || 0,
      rate: c.rate || 0,
      amountCents: c.amount || 0,
      status: c.status,
      note: c.note || "",
      settlementId: c.settlement_id || null,
    })),
  };
}

async function adminUpdateAdvocate(request, env, idParam) {
  const id = Number(idParam) || 0;
  const row = await env.DB.prepare("SELECT * FROM advocate_profiles WHERE id = ?").bind(id).first();
  if (!row) throw new HttpError(404, "推广者不存在");
  const body = await readJson(request);
  const sets = [];
  const vals = [];
  if (body.status !== undefined) {
    if (!["active", "frozen", "revoked"].includes(body.status)) throw new HttpError(400, "状态不正确");
    sets.push("status = ?");
    vals.push(body.status);
  }
  if (body.adminNote !== undefined) {
    sets.push("admin_note = ?");
    vals.push(cleanProductText(body.adminNote, 500));
  }
  // 管理员可直接修正推广渠道 / 量级 / 账号 / 推广方式 / 说明
  if (body.channels !== undefined) {
    const list = Array.isArray(body.channels) ? body.channels : [];
    const clean = Array.from(new Set(list.map((x) => cleanProductText(x, 20)).filter(Boolean))).slice(0, 12);
    for (const c of clean) if (!ADVOCATE_CHANNEL_OPTIONS.includes(c)) throw new HttpError(400, "推广渠道选项不正确");
    if (!clean.length) throw new HttpError(400, "请选择至少一个推广渠道");
    sets.push("channels = ?", "channel = ?");
    vals.push(JSON.stringify(clean), clean.join("、"));
  }
  for (const [key, col, max, label] of [
    ["audienceSize", "audience_size", 20, "粉丝 / 私域量级"],
    ["platformAccount", "platform_account", 200, "主要平台账号或主页链接"],
    ["promoStyle", "promo_style", 200, "推广方式"],
    ["channelOther", "channel_other", 200, "其他渠道说明"],
    ["bio", "bio", 300, "补充说明"],
  ]) {
    if (body[key] !== undefined) {
      const v = cleanProductText(body[key], max);
      if (key === "audienceSize" && v && !ADVOCATE_AUDIENCE_OPTIONS.includes(v)) throw new HttpError(400, "粉丝 / 私域量级选项不正确");
      sets.push(col + " = ?");
      vals.push(v);
    }
  }
  if (!sets.length) throw new HttpError(400, "没有需要更新的内容");
  sets.push("updated_at = ?");
  vals.push(Date.now(), id);
  await env.DB.prepare(`UPDATE advocate_profiles SET ${sets.join(", ")} WHERE id = ?`).bind(...vals).run();
  return { ok: true };
}

// 结算月归属：按北京时间自然月，返回 [月初 0 点, 次月月初 0 点) 的毫秒时间戳
function advocateMonthRangeMs(month) {
  const m = String(month || "").match(/^(\d{4})-(0[1-9]|1[0-2])$/);
  if (!m) throw new HttpError(400, "月份格式应为 YYYY-MM");
  const start = Date.UTC(Number(m[1]), Number(m[2]) - 1, 1) - 8 * 3600 * 1000;
  const end = Date.UTC(Number(m[1]), Number(m[2]), 1) - 8 * 3600 * 1000;
  return [start, end];
}
// 默认结算月份：上一个月（每月月底结算上个月佣金）
function defaultSettlementMonth(now = Date.now()) {
  const bj = new Date(now + 8 * 3600 * 1000);
  const d = new Date(Date.UTC(bj.getUTCFullYear(), bj.getUTCMonth() - 1, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}

async function adminAdvocateSettlements(env, url) {
  const month = url.searchParams.get("month") || defaultSettlementMonth();
  const [, end] = advocateMonthRangeMs(month);
  const [profilesRes, pendingRes, settleRes] = await Promise.all([
    env.DB.prepare(
      `SELECT p.*, u.email AS user_email, u.nickname AS user_nickname
       FROM advocate_profiles p JOIN users u ON u.id = p.user_id ORDER BY p.id DESC`,
    ).all(),
    env.DB.prepare(
      `SELECT inviter_id, COALESCE(SUM(amount), 0) AS amount,
         COALESCE(SUM(CASE WHEN kind = 'order' THEN 1 ELSE 0 END), 0) AS order_count
       FROM advocate_commissions WHERE status = 'pending' AND created_at < ?
       GROUP BY inviter_id`,
    )
      .bind(end)
      .all(),
    env.DB.prepare("SELECT * FROM advocate_settlements WHERE month = ?").bind(month).all(),
  ]);
  const pendingMap = new Map((pendingRes.results || []).map((r) => [r.inviter_id, r]));
  const settleMap = new Map((settleRes.results || []).map((r) => [r.inviter_id, r]));
  const items = [];
  for (const p of profilesRes.results || []) {
    const pend = pendingMap.get(p.id);
    const st = settleMap.get(p.id);
    const pendAmount = Number((pend && pend.amount) || 0);
    if (!st && pendAmount <= 0) continue;
    const lv = advocateLevelOf(p.level);
    items.push({
      advocateId: p.id,
      code: p.code,
      level: lv.level,
      levelName: lv.name,
      rate: lv.rate,
      status: p.status,
      realName: p.real_name || "",
      email: p.user_email,
      nickname: p.user_nickname || "",
      alipayAccount: p.alipay_account || "",
      alipayName: p.alipay_name || "",
      alipayQr: p.alipay_qr || "",
      pendingCents: st ? 0 : pendAmount,
      pendingCount: st ? 0 : Number((pend && pend.order_count) || 0),
      settlement: st
        ? {
            id: st.id,
            amountCents: st.amount || 0,
            orderCount: st.order_count || 0,
            status: st.status,
            paidAt: st.paid_at || null,
            note: st.note || "",
            createdAt: st.created_at,
          }
        : null,
    });
  }
  const totals = {
    pendingCents: items.reduce((s, x) => s + (x.settlement ? 0 : x.pendingCents), 0),
    unpaidCents: items.reduce((s, x) => s + (x.settlement && x.settlement.status === "pending" ? x.settlement.amountCents : 0), 0),
    paidCents: items.reduce((s, x) => s + (x.settlement && x.settlement.status === "paid" ? x.settlement.amountCents : 0), 0),
  };
  return { month, defaultMonth: defaultSettlementMonth(), items, totals };
}

async function adminCreateAdvocateSettlements(request, env) {
  const body = await readJson(request);
  const month = String(body.month || "");
  const [, end] = advocateMonthRangeMs(month);
  let profiles;
  if (body.advocateId) {
    profiles = (await env.DB.prepare("SELECT * FROM advocate_profiles WHERE id = ?").bind(Number(body.advocateId) || 0).all()).results || [];
  } else {
    profiles = (await env.DB.prepare("SELECT * FROM advocate_profiles WHERE status = 'active'").all()).results || [];
  }
  const now = Date.now();
  let created = 0;
  let skipped = 0;
  for (const p of profiles) {
    // 冻结/取消资格期间不生成结算单；负净额（扣回大于新增）保留滚入下期
    if (p.status !== "active") {
      skipped++;
      continue;
    }
    const ex = await env.DB.prepare("SELECT id FROM advocate_settlements WHERE inviter_id = ? AND month = ?").bind(p.id, month).first();
    if (ex) {
      skipped++;
      continue;
    }
    // 聚合截至该月月底的全部未结算佣金：跨月遗留（含退款负向扣回）选任意月份结算都会一并结清；
    // 若净额为负则保留滚入下期，不会被月份窗口漏掉
    const agg = await env.DB.prepare(
      `SELECT COALESCE(SUM(amount), 0) AS amount,
         COALESCE(SUM(CASE WHEN kind = 'order' THEN 1 ELSE 0 END), 0) AS order_count
       FROM advocate_commissions WHERE inviter_id = ? AND status = 'pending' AND created_at < ?`,
    )
      .bind(p.id, end)
      .first();
    const amount = Number((agg && agg.amount) || 0);
    const count = Number((agg && agg.order_count) || 0);
    if (amount <= 0) {
      skipped++;
      continue;
    }
    await env.DB.batch([
      env.DB.prepare("INSERT INTO advocate_settlements (inviter_id, month, amount, order_count, status, created_at) VALUES (?, ?, ?, ?, 'pending', ?)").bind(
        p.id,
        month,
        amount,
        count,
        now,
      ),
      env.DB.prepare(
        `UPDATE advocate_commissions SET status = 'settled', settled_at = ?, updated_at = ?,
           settlement_id = (SELECT id FROM advocate_settlements WHERE inviter_id = ? AND month = ?)
         WHERE inviter_id = ? AND status = 'pending' AND created_at < ?`,
      ).bind(now, now, p.id, month, p.id, end),
    ]);
    created++;
  }
  return { ok: true, month, created, skipped };
}

async function adminAdvocateSettlementAction(request, env, idParam, action) {
  const id = Number(idParam) || 0;
  const row = await env.DB.prepare("SELECT * FROM advocate_settlements WHERE id = ?").bind(id).first();
  if (!row) throw new HttpError(404, "结算单不存在");
  const body = (await readJson(request)) || {};
  const now = Date.now();
  if (action === "pay") {
    if (row.status === "paid") return { ok: true, alreadyPaid: true };
    const note = cleanProductText(body.note, 200);
    await env.DB.prepare("UPDATE advocate_settlements SET status = 'paid', paid_at = ?, note = ? WHERE id = ? AND status = 'pending'")
      .bind(now, note || row.note || "", id)
      .run();
    return { ok: true };
  }
  if (action === "reopen") {
    await env.DB.prepare("UPDATE advocate_settlements SET status = 'pending', paid_at = NULL WHERE id = ? AND status = 'paid'").bind(id).run();
    return { ok: true };
  }
  throw new HttpError(400, "不支持的操作");
}

/* ---------------- 后台管理 ---------------- */

function adminTemplateView(t, items = []) {
  let list = (items || []).map((r) => templateItemView(r, true));
  if (!list.length && (t.prompt_zh || t.cover)) list = [legacyItemFromTemplate(t)];
  return {
    id: t.id,
    cat: t.cat,
    catName: t.catName || "",
    title: t.title,
    tool: t.tool,
    ratio: t.ratio || "",
    coverMotion: t.cover_motion || "",
    effect: t.effect || "[]",
    tags: parseTags(t.tags),
    points: Number(t.points) || 0,
    cover: t.cover || "",
    icon: t.icon || "",
    color: t.color || "",
    itemCount: list.length,
    items: list,
    unlocks: t.unlock_count || 0,
    favs: t.fav_count || 0,
    created: t.created,
  };
}

async function adminListTemplates(env) {
  const [rows, itemRows] = await Promise.all([
    env.DB.prepare(
      `SELECT t.id, t.cat, t.title, t.tool, t.ratio, t.tags, t.points, t.cover, t.cover_motion, t.effect, t.icon, t.color,
         t.prompt_zh, t.prompt_en, t.params, t.tips, t.created, c.name AS catName,
         ${TPL_COUNT_COLUMNS}
       FROM templates t LEFT JOIN categories c ON c.id = t.cat
       ORDER BY t.id DESC`,
    ).all(),
    env.DB.prepare(
      "SELECT id, template_id, title, image, prompt_zh, prompt_en, params, tips FROM template_items ORDER BY template_id ASC, sort_order ASC, id ASC",
    ).all(),
  ]);
  const byTpl = new Map();
  for (const r of itemRows.results || []) {
    if (!byTpl.has(r.template_id)) byTpl.set(r.template_id, []);
    byTpl.get(r.template_id).push(r);
  }
  return (rows.results || []).map((t) => adminTemplateView(t, byTpl.get(t.id) || []));
}

async function fetchAdminTemplate(env, id) {
  const [t, itemRows] = await Promise.all([
    env.DB.prepare(
      `SELECT t.id, t.cat, t.title, t.tool, t.ratio, t.tags, t.points, t.cover, t.cover_motion, t.effect, t.icon, t.color,
         t.prompt_zh, t.prompt_en, t.params, t.tips, t.created, c.name AS catName,
         ${TPL_COUNT_COLUMNS}
       FROM templates t LEFT JOIN categories c ON c.id = t.cat WHERE t.id = ?`,
    )
      .bind(id)
      .first(),
    env.DB.prepare(
      "SELECT id, title, image, prompt_zh, prompt_en, params, tips FROM template_items WHERE template_id = ? ORDER BY sort_order ASC, id ASC",
    )
      .bind(id)
      .all(),
  ]);
  return t ? adminTemplateView(t, itemRows.results || []) : null;
}

function field(body, key, max, { required = false, label = key } = {}) {
  const value = String(body[key] == null ? "" : body[key]).trim();
  if (required && !value) throw new HttpError(400, `${label}不能为空`);
  if (value.length > max) throw new HttpError(400, `${label}不能超过 ${max} 字`);
  return value;
}

/** 图片地址校验：允许 http(s) 链接或站内相对路径（如 /api/media/…） */
function validateImageUrl(value, label) {
  if (!value) return "";
  if (/^https?:\/\//i.test(value)) return value;
  if (/^[A-Za-z0-9_./-]+$/.test(value) && !value.startsWith("//")) return value;
  throw new HttpError(400, `${label}需为 http(s) 链接或站内相对路径`);
}

const MAX_TEMPLATE_ITEMS = 200;
const MAX_TEMPLATE_POINTS = 99999;

async function validateTemplateBody(env, body) {
  const title = field(body, "title", 100, { required: true, label: "标题" });
  const cat = field(body, "cat", 32, { required: true, label: "分类" });
  const catRow = await env.DB.prepare("SELECT id, icon, color FROM categories WHERE id = ?").bind(cat).first();
  if (!catRow) throw new HttpError(400, "分类不存在");
  // 模板按组自由定价（默认 20），不再全站统一价格
  let points = TEMPLATE_POINTS;
  if (body.points !== undefined && body.points !== null && body.points !== "") {
    const n = Number(body.points);
    if (!Number.isInteger(n) || n < 1 || n > MAX_TEMPLATE_POINTS) {
      throw new HttpError(400, `积分价格需为 1–${MAX_TEMPLATE_POINTS} 的整数`);
    }
    points = n;
  }
  // 全站适配所有生图模型，不再要求后台选择适用工具；未传时新建为空、编辑时保留原值
  const tool = body.tool === undefined || body.tool === null ? null : field(body, "tool", 40, { label: "适用工具" });
  // 封面比例：可为空（按原图比例展示），否则为 W:H 形式（如 1:1、3:4、16:9）
  let ratio = null;
  if (body.ratio !== undefined && body.ratio !== null) {
    ratio = field(body, "ratio", 8, { label: "封面比例" }).replace(/[／/]/g, ":");
    if (ratio && !/^[1-9]\d?:[1-9]\d?$/.test(ratio)) throw new HttpError(400, "封面比例格式不正确，示例 1:1、3:4、16:9");
  }
  // 封面动效：'' 静态；'long' 长图轮播（固定 9:16，鼠标悬停时图片从上往下缓慢滚动展示整张长图）
  const coverMotionRaw = field(body, "coverMotion", 16, { label: "封面动效" });
  if (coverMotionRaw && coverMotionRaw !== "long") throw new HttpError(400, "封面动效仅支持长图轮播");
  const coverMotion = coverMotionRaw === "long" ? "long" : "";
  if (coverMotion === "long") ratio = "9:16";
  let tags = [];
  try {
    tags = normalizeTags(body.tags);
  } catch (e) {
    throw new HttpError(400, e.message);
  }
  const cover = validateImageUrl(field(body, "cover", 500, { label: "封面图" }), "封面图");
  // 效果对比示例：[{ before: 原图, after: 出图, label?: 说明 }]，最多 4 组；为空则清空
  let effect = [];
  let effectFinal = null;
  try {
    const rawEff = body.effect === undefined ? undefined : typeof body.effect === "string" ? JSON.parse(body.effect || "[]") : body.effect;
    if (rawEff !== undefined && rawEff !== null) {
      if (!Array.isArray(rawEff)) throw new HttpError(400, "效果示例格式不正确");
      effect = rawEff
        .map((x) => ({
          before: validateImageUrl(String((x && x.before) || "").trim(), "效果示例原图"),
          after: validateImageUrl(String((x && x.after) || "").trim(), "效果示例出图"),
          label: String((x && x.label) || "").trim().slice(0, 60),
        }))
        .filter((x) => x.before || x.after);
      if (effect.length > 4) throw new HttpError(400, "效果示例最多 4 组");
      if (effect.some((x) => !x.before || !x.after)) throw new HttpError(400, "效果示例需要同时包含原图和出图");
      effectFinal = effect;
    }
  } catch (e) {
    if (e instanceof HttpError) throw e;
    throw new HttpError(400, "效果示例格式不正确");
  }

  // 提示词条目：每张图对应 1 条提示词；兼容旧请求体（未传 items 时按单条处理）
  let rawItems;
  if (Array.isArray(body.items) && body.items.length) {
    if (body.items.length > MAX_TEMPLATE_ITEMS) {
      throw new HttpError(400, `提示词条目最多 ${MAX_TEMPLATE_ITEMS} 条`);
    }
    rawItems = body.items;
  } else {
    const promptZh = field(body, "promptZh", 20000, { required: true, label: "中文提示词" });
    rawItems = [{ image: body.itemImage || cover, promptZh, promptEn: body.promptEn, params: body.params, tips: body.tips }];
  }
  const items = rawItems.map((raw, idx) => {
    const it = raw && typeof raw === "object" ? raw : {};
    const label = `第 ${idx + 1} 条`;
    return {
      title: field(it, "title", 60, { label: `${label}小标题` }),
      image: validateImageUrl(field(it, "image", 500, { label: `${label}图片` }), `${label}图片`),
      promptZh: field(it, "promptZh", 20000, { required: true, label: `${label}中文提示词` }),
      promptEn: field(it, "promptEn", 20000, { label: `${label}英文提示词` }),
      params: field(it, "params", 5000, { label: `${label}参数建议` }),
      tips: field(it, "tips", 5000, { label: `${label}使用技巧` }),
    };
  });
  const icon = field(body, "icon", 16, { label: "图标" }) || catRow.icon || "";
  const color = field(body, "color", 16, { label: "颜色" }) || catRow.color || "#111827";
  if (!/^#[0-9a-fA-F]{3,8}$/.test(color)) throw new HttpError(400, "颜色格式不正确，示例 #111827");
  const first = items[0];
  return {
    title,
    cat,
    points,
    tool,
    ratio,
    coverMotion,
    effect: effectFinal === null ? null : JSON.stringify(effectFinal),
    tags: tagsToDb(tags),
    cover,
    icon,
    color,
    // templates 表保留首条提示词作为摘要/兼容字段，完整内容以 template_items 为准
    promptZh: first.promptZh,
    promptEn: first.promptEn,
    params: first.params,
    tips: first.tips,
    items,
  };
}

function insertItemStatements(env, templateId, items, now) {
  return items.map((it, idx) =>
    env.DB.prepare(
      `INSERT INTO template_items (template_id, sort_order, title, image, prompt_zh, prompt_en, params, tips, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).bind(templateId, idx, it.title, it.image, it.promptZh, it.promptEn, it.params, it.tips, now, now),
  );
}

async function adminCreateTemplate(request, env) {
  const v = await validateTemplateBody(env, await readJson(request));
  const now = Date.now();
  const created = new Date(now).toISOString().slice(0, 10);
  const res = await env.DB.prepare(
    `INSERT INTO templates (cat, title, tool, ratio, tags, points, cover, cover_motion, effect, icon, color, prompt_zh, prompt_en, params, tips, unlocks, favs, created, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 0, ?, ?, ?)`,
  )
    .bind(
      v.cat,
      v.title,
      v.tool || "",
      v.ratio || "",
      v.tags,
      v.points,
      v.cover,
      v.coverMotion || "",
      v.effect === null ? "[]" : v.effect,
      v.icon,
      v.color,
      v.promptZh,
      v.promptEn,
      v.params,
      v.tips,
      created,
      now,
      now,
    )
    .run();
  const id = res.meta && res.meta.last_row_id;
  if (!id) throw new HttpError(500, "模板创建失败，请重试");
  await env.DB.batch(insertItemStatements(env, id, v.items, now));
  return fetchAdminTemplate(env, id);
}

async function adminUpdateTemplate(request, env, idParam) {
  const id = Number(idParam);
  if (!Number.isInteger(id) || id <= 0) throw new HttpError(404, "模板不存在");
  const existing = await env.DB.prepare("SELECT id, tool, ratio, effect FROM templates WHERE id = ?").bind(id).first();
  if (!existing) throw new HttpError(404, "模板不存在");
  const v = await validateTemplateBody(env, await readJson(request));
  const tool = v.tool === null ? existing.tool : v.tool;
  const ratio = v.ratio === null ? existing.ratio || "" : v.ratio;
  const now = Date.now();
  await env.DB.batch([
    env.DB.prepare(
      `UPDATE templates SET cat = ?, title = ?, tool = ?, ratio = ?, tags = ?, points = ?, cover = ?, cover_motion = ?, effect = ?, icon = ?, color = ?,
         prompt_zh = ?, prompt_en = ?, params = ?, tips = ?, updated_at = ? WHERE id = ?`,
    ).bind(
      v.cat,
      v.title,
      tool,
      ratio,
      v.tags,
      v.points,
      v.cover,
      v.coverMotion || "",
      v.effect || "[]",
      v.icon,
      v.color,
      v.promptZh,
      v.promptEn,
      v.params,
      v.tips,
      now,
      id,
    ),
    env.DB.prepare("DELETE FROM template_items WHERE template_id = ?").bind(id),
    ...insertItemStatements(env, id, v.items, now),
  ]);
  return fetchAdminTemplate(env, id);
}

async function adminDeleteTemplate(env, idParam) {
  const id = Number(idParam);
  if (!Number.isInteger(id) || id <= 0) throw new HttpError(404, "模板不存在");
  const existing = await env.DB.prepare("SELECT id FROM templates WHERE id = ?").bind(id).first();
  if (!existing) throw new HttpError(404, "模板不存在");
  await env.DB.batch([
    env.DB.prepare("DELETE FROM unlocks WHERE template_id = ?").bind(id),
    env.DB.prepare("DELETE FROM favorites WHERE template_id = ?").bind(id),
    env.DB.prepare("DELETE FROM template_items WHERE template_id = ?").bind(id),
    env.DB.prepare("DELETE FROM templates WHERE id = ?").bind(id),
  ]);
  return { ok: true };
}

async function adminListCategories(env) {
  const rows = await env.DB.prepare(
    `SELECT c.id, c.name, c.icon, c.color, c.sort_order,
       (SELECT COUNT(*) FROM templates t WHERE t.cat = c.id) AS templateCount
     FROM categories c ORDER BY c.sort_order ASC, c.id ASC`,
  ).all();
  return (rows.results || []).map((c) => ({
    id: c.id,
    name: c.name,
    icon: c.icon,
    color: c.color,
    sortOrder: c.sort_order,
    templateCount: c.templateCount,
  }));
}

async function nextCategoryOrder(env) {
  const row = await env.DB.prepare("SELECT COALESCE(MAX(sort_order), 0) AS m FROM categories").first();
  return (row && row.m ? row.m : 0) + 1;
}

function validateCategoryFields(body, { requireId = false } = {}) {
  let id = "";
  if (requireId) {
    id = String(body.id == null ? "" : body.id).trim();
    if (!/^[a-z0-9][a-z0-9-]{1,31}$/.test(id)) {
      throw new HttpError(400, "分类标识需为 2–32 位小写字母、数字或短横线");
    }
  }
  const name = String(body.name == null ? "" : body.name).trim();
  if (!name || name.length > 30) throw new HttpError(400, "分类名称需为 1–30 字");
  const icon = String(body.icon == null ? "" : body.icon).trim();
  if (icon.length > 16) throw new HttpError(400, "图标过长");
  let color = String(body.color == null ? "" : body.color).trim() || "#111827";
  if (!/^#[0-9a-fA-F]{3,8}$/.test(color)) throw new HttpError(400, "颜色格式不正确，示例 #111827");
  let sortOrder = null;
  if (body.sortOrder !== undefined && body.sortOrder !== "") {
    sortOrder = Number(body.sortOrder);
    if (!Number.isInteger(sortOrder) || sortOrder < 0 || sortOrder > 9999) {
      throw new HttpError(400, "排序需为 0–9999 的整数");
    }
  }
  return { id, name, icon, color, sortOrder };
}

async function adminCreateCategory(request, env) {
  const v = validateCategoryFields(await readJson(request), { requireId: true });
  const existing = await env.DB.prepare("SELECT id FROM categories WHERE id = ?").bind(v.id).first();
  if (existing) throw new HttpError(409, "分类标识已存在");
  const sortOrder = v.sortOrder == null ? await nextCategoryOrder(env) : v.sortOrder;
  await env.DB.prepare("INSERT INTO categories (id, name, icon, color, sort_order) VALUES (?, ?, ?, ?, ?)")
    .bind(v.id, v.name, v.icon, v.color, sortOrder)
    .run();
  return { id: v.id, name: v.name, icon: v.icon, color: v.color, sortOrder };
}

async function adminUpdateCategory(request, env, id) {
  const existing = await env.DB.prepare("SELECT id, sort_order FROM categories WHERE id = ?").bind(id).first();
  if (!existing) throw new HttpError(404, "分类不存在");
  const v = validateCategoryFields(await readJson(request));
  const sortOrder = v.sortOrder == null ? existing.sort_order : v.sortOrder;
  await env.DB.prepare("UPDATE categories SET name = ?, icon = ?, color = ?, sort_order = ? WHERE id = ?")
    .bind(v.name, v.icon, v.color, sortOrder, id)
    .run();
  return { id, name: v.name, icon: v.icon, color: v.color, sortOrder };
}

async function adminDeleteCategory(env, id) {
  const existing = await env.DB.prepare("SELECT id FROM categories WHERE id = ?").bind(id).first();
  if (!existing) throw new HttpError(404, "分类不存在");
  const used = await env.DB.prepare("SELECT COUNT(*) AS n FROM templates WHERE cat = ?").bind(id).first();
  if (used && used.n > 0) throw new HttpError(409, "该分类下仍有模板，无法删除");
  await env.DB.prepare("DELETE FROM categories WHERE id = ?").bind(id).run();
  return { ok: true };
}

/* ---- 目标平台预设（详情页复制提示词用） ---- */

// locked 前台只拿启用项；后台多返回 enabled / sortOrder
function platformPresetView(r, admin = false) {
  const v = {
    id: r.id,
    name: r.name || "",
    icon: r.icon || "",
    color: r.color || "",
    ratio: r.ratio || "",
    size: r.size || "",
    language: r.language || "",
    requirements: r.requirements || "",
  };
  if (admin) {
    v.enabled = !!r.enabled;
    v.sortOrder = r.sort_order;
  }
  return v;
}

async function adminListPlatforms(env) {
  const rows = await env.DB.prepare(
    "SELECT id, name, icon, color, ratio, size, language, requirements, enabled, sort_order FROM platform_presets ORDER BY sort_order ASC, id ASC",
  ).all();
  return (rows.results || []).map((r) => platformPresetView(r, true));
}

async function nextPlatformOrder(env) {
  const row = await env.DB.prepare("SELECT COALESCE(MAX(sort_order), 0) AS m FROM platform_presets").first();
  return (row && row.m ? row.m : 0) + 1;
}

function validatePlatformFields(body) {
  const name = String(body.name == null ? "" : body.name).trim();
  if (!name || [...name].length > 30) throw new HttpError(400, "平台名称需为 1–30 字");
  const icon = String(body.icon == null ? "" : body.icon).trim();
  if (icon) {
    if ([...icon].length > 300) throw new HttpError(400, "图标地址最多 300 字");
    if (!/^(https?:\/\/|\/)/i.test(icon)) {
      throw new HttpError(400, "图标地址需为站内路径（如 /assets/platforms/amazon.svg）或 https 链接");
    }
  }
  let color = String(body.color == null ? "" : body.color).trim();
  if (color) {
    if (!/^#[0-9a-fA-F]{6}$/.test(color)) throw new HttpError(400, "主题色格式不正确，示例 #FF9900（16 进制 6 位）");
    color = color.toUpperCase();
  }
  const ratio = String(body.ratio == null ? "" : body.ratio)
    .trim()
    .replace(/[／/]/g, ":");
  if (!/^[1-9]\d?:[1-9]\d?$/.test(ratio)) throw new HttpError(400, "画幅比例格式不正确，示例 1:1、3:4、4:5");
  const size = String(body.size == null ? "" : body.size).trim();
  if (!size || [...size].length > 40) throw new HttpError(400, "输出尺寸需为 1–40 字，示例 2000×2000");
  const language = String(body.language == null ? "" : body.language).trim();
  if (!language || [...language].length > 60) throw new HttpError(400, "图片文字语言需为 1–60 字");
  const requirements = String(body.requirements == null ? "" : body.requirements)
    .replace(/\r\n/g, "\n")
    .trim();
  if (!requirements) throw new HttpError(400, "请填写合规要求");
  if ([...requirements].length > 2000) throw new HttpError(400, "合规要求最多 2000 字");
  const enabled = body.enabled === undefined ? 1 : body.enabled === true || body.enabled === 1 || body.enabled === "1" ? 1 : 0;
  let sortOrder = null;
  if (body.sortOrder !== undefined && body.sortOrder !== "" && body.sortOrder !== null) {
    sortOrder = Number(body.sortOrder);
    if (!Number.isInteger(sortOrder) || sortOrder < 0 || sortOrder > 9999) {
      throw new HttpError(400, "排序需为 0–9999 的整数");
    }
  }
  return { name, icon, color, ratio, size, language, requirements, enabled, sortOrder };
}

async function adminCreatePlatform(request, env) {
  const v = validatePlatformFields(await readJson(request));
  const dup = await env.DB.prepare("SELECT id FROM platform_presets WHERE name = ?").bind(v.name).first();
  if (dup) throw new HttpError(409, "平台名称已存在");
  const sortOrder = v.sortOrder == null ? await nextPlatformOrder(env) : v.sortOrder;
  const now = Date.now();
  const res = await env.DB.prepare(
    "INSERT INTO platform_presets (name, icon, color, ratio, size, language, requirements, enabled, sort_order, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
  )
    .bind(v.name, v.icon, v.color, v.ratio, v.size, v.language, v.requirements, v.enabled, sortOrder, now, now)
    .run();
  const id = res && res.meta ? res.meta.last_row_id : null;
  return platformPresetView({ id, ...v, sort_order: sortOrder }, true);
}

async function adminUpdatePlatform(request, env, idParam) {
  const id = Number(idParam);
  if (!Number.isInteger(id) || id <= 0) throw new HttpError(404, "平台预设不存在");
  const existing = await env.DB.prepare("SELECT id, sort_order FROM platform_presets WHERE id = ?").bind(id).first();
  if (!existing) throw new HttpError(404, "平台预设不存在");
  const v = validatePlatformFields(await readJson(request));
  const dup = await env.DB.prepare("SELECT id FROM platform_presets WHERE name = ? AND id != ?").bind(v.name, id).first();
  if (dup) throw new HttpError(409, "平台名称已存在");
  const sortOrder = v.sortOrder == null ? existing.sort_order : v.sortOrder;
  await env.DB.prepare(
    "UPDATE platform_presets SET name = ?, icon = ?, color = ?, ratio = ?, size = ?, language = ?, requirements = ?, enabled = ?, sort_order = ?, updated_at = ? WHERE id = ?",
  )
    .bind(v.name, v.icon, v.color, v.ratio, v.size, v.language, v.requirements, v.enabled, sortOrder, Date.now(), id)
    .run();
  return platformPresetView({ id, ...v, sort_order: sortOrder }, true);
}

async function adminDeletePlatform(env, idParam) {
  const id = Number(idParam);
  if (!Number.isInteger(id) || id <= 0) throw new HttpError(404, "平台预设不存在");
  const existing = await env.DB.prepare("SELECT id FROM platform_presets WHERE id = ?").bind(id).first();
  if (!existing) throw new HttpError(404, "平台预设不存在");
  await env.DB.prepare("DELETE FROM platform_presets WHERE id = ?").bind(id).run();
  return { ok: true };
}

async function adminListOrders(env, url) {
  let limit = parseInt(url.searchParams.get("limit") || "200", 10);
  if (!Number.isInteger(limit) || limit < 1) limit = 200;
  limit = Math.min(limit, 500);
  const rows = await env.DB.prepare(
    `SELECT o.*, u.email AS email FROM orders o LEFT JOIN users u ON u.id = o.user_id
     ORDER BY o.created_at DESC LIMIT ?`,
  )
    .bind(limit)
    .all();
  return (rows.results || []).map((o) => ({
    ...orderView(o),
    planId: o.plan_id,
    email: o.email || "",
    alipayTradeNo: o.alipay_trade_no || "",
  }));
}

function adminUserView(env, u) {
  return {
    id: u.id,
    email: u.email,
    points: u.points,
    forever: !!u.forever,
    isAdmin: isAdminEmail(env, u.email),
    hasPassword: !!u.has_password,
    unlocks: u.unlocks || 0,
    favs: u.favs || 0,
    sessions: u.sessions || 0,
    paidOrders: u.paid_orders || 0,
    paidAmount: Number(u.paid_cents || 0) / 100,
    created: formatTime(u.created_at),
    createdTs: u.created_at,
    updated: formatTime(u.updated_at),
  };
}

async function adminListUsers(env, url) {
  let limit = parseInt(url.searchParams.get("limit") || "500", 10);
  if (!Number.isInteger(limit) || limit < 1) limit = 500;
  limit = Math.min(limit, 1000);
  const now = Date.now();
  const [rows, summary] = await Promise.all([
    env.DB.prepare(
      `SELECT u.id, u.email, u.points, u.forever, u.created_at, u.updated_at,
         CASE WHEN u.password_hash IS NOT NULL AND u.password_hash != '' THEN 1 ELSE 0 END AS has_password,
         (SELECT COUNT(*) FROM unlocks x WHERE x.user_id = u.id) AS unlocks,
         (SELECT COUNT(*) FROM favorites f WHERE f.user_id = u.id) AS favs,
         (SELECT COUNT(*) FROM sessions s WHERE s.user_id = u.id AND s.expires_at > ?) AS sessions,
         (SELECT COUNT(*) FROM orders o WHERE o.user_id = u.id AND o.status = 'paid') AS paid_orders,
         (SELECT COALESCE(SUM(o.price_cents), 0) FROM orders o WHERE o.user_id = u.id AND o.status = 'paid') AS paid_cents
       FROM users u ORDER BY u.created_at DESC, u.id DESC LIMIT ?`,
    )
      .bind(now, limit)
      .all(),
    env.DB.prepare(
      `SELECT
         (SELECT COUNT(*) FROM users) AS total,
         (SELECT COUNT(*) FROM users WHERE forever = 1) AS forever,
         (SELECT COUNT(*) FROM users WHERE password_hash IS NOT NULL AND password_hash != '') AS has_password,
         (SELECT COUNT(DISTINCT user_id) FROM orders WHERE status = 'paid') AS paid_users,
         (SELECT COALESCE(SUM(price_cents), 0) FROM orders WHERE status = 'paid') AS paid_cents`,
    ).first(),
  ]);
  const s = summary || {};
  return {
    users: (rows.results || []).map((u) => adminUserView(env, u)),
    summary: {
      total: s.total || 0,
      forever: s.forever || 0,
      hasPassword: s.has_password || 0,
      paidUsers: s.paid_users || 0,
      paidAmount: Number(s.paid_cents || 0) / 100,
    },
  };
}

/* ---------------- 图片存储（KV + 边缘缓存） ---------------- */

async function handleGetMedia(request, env, key, cors, headOnly = false) {
  if (!isValidMediaKey(key)) throw new HttpError(404, "图片不存在");
  if (!env.MEDIA) throw new HttpError(503, "图片存储尚未配置");
  const cache = typeof caches !== "undefined" && caches.default ? caches.default : null;
  let cacheKey = null;
  if (cache) {
    cacheKey = new Request(new URL(request.url).toString(), { method: "GET" });
    const hit = await cache.match(cacheKey);
    if (hit) return headOnly ? new Response(null, { status: hit.status, headers: hit.headers }) : hit;
  }
  const stored = await env.MEDIA.getWithMetadata(key, "arrayBuffer");
  const value = stored && stored.value;
  if (!value) throw new HttpError(404, "图片不存在");
  const meta = (stored && stored.metadata) || {};
  const headers = {
    ...cors,
    // 公开只读图片统一用 *：前端「下载参考图」要 fetch 成 blob，且边缘缓存按 URL 复用，
    // 若按来源回显具体 Origin，先由无 Origin 请求（如服务端校验）写入的缓存会让浏览器 CORS 失败
    "Access-Control-Allow-Origin": "*",
    "Content-Type": meta.contentType || "application/octet-stream",
    "Content-Length": String(value.byteLength),
    "Cache-Control": "public, max-age=31536000, immutable",
    "X-Content-Type-Options": "nosniff",
    "Content-Disposition": "inline",
  };
  const res = new Response(headOnly ? null : value, { status: 200, headers });
  if (cache && cacheKey) {
    try {
      // 用独立副本写入边缘缓存，避免与返回给浏览器的响应争用同一 body 流
      const cached = new Response(value.slice(0), { status: 200, headers: res.headers });
      await cache.put(cacheKey, cached);
    } catch {
      /* 缓存失败不影响图片返回 */
    }
  }
  return res;
}

/** 读取并校验上传的图片（模板封面与用户头像共用）：仅真实位图、≤5MB、按文件头识别类型 */
async function readUploadedImage(request, env) {
  if (!env.MEDIA) throw new HttpError(503, "图片存储尚未配置，请稍后重试");
  const contentType = String(request.headers.get("Content-Type") || "").toLowerCase();
  if (!contentType.includes("multipart/form-data")) throw new HttpError(400, "请以表单方式上传图片");
  let form;
  try {
    form = await request.formData();
  } catch {
    throw new HttpError(400, "上传数据格式不正确");
  }
  const file = form.get("file");
  if (!file || typeof file === "string" || typeof file.arrayBuffer !== "function") {
    throw new HttpError(400, "请选择要上传的图片");
  }
  if (file.size > MAX_MEDIA_BYTES) throw new HttpError(400, "图片不能超过 5MB");
  if (!file.size) throw new HttpError(400, "图片内容为空");
  const bytes = new Uint8Array(await file.arrayBuffer());
  const kind = sniffImageType(bytes);
  if (!kind) throw new HttpError(400, "仅支持 JPG / PNG / WebP / GIF / AVIF 图片");
  return { bytes, kind };
}

async function putMedia(env, key, bytes, kind) {
  try {
    await env.MEDIA.put(key, bytes.buffer, {
      metadata: { contentType: kind.mime, size: bytes.byteLength },
    });
  } catch (e) {
    console.error("[lunasol] media put failed", e);
    throw new HttpError(503, "图片上传失败，请稍后重试");
  }
}

async function adminUploadMedia(request, env) {
  const { bytes, kind } = await readUploadedImage(request, env);
  const key = buildMediaKey(kind.ext);
  await putMedia(env, key, bytes, kind);
  return { url: `/api/media/${key}`, key, size: bytes.byteLength, type: kind.mime };
}

/* ---------------- 账户信息 ---------------- */

/** 更新用户名（昵称）或清空头像：仅允许修改当前登录用户自己的资料 */
async function updateProfile(request, env) {
  const { user } = await requireAuth(request, env);
  const body = await readJson(request);
  const nickname = String(body.nickname == null ? "" : body.nickname)
    .replace(/[\u0000-\u001f\u007f<>]/g, "")
    .trim();
  if ([...nickname].length > 24) throw new HttpError(400, "用户名最多 24 个字符");
  const now = Date.now();
  if (body.clearAvatar === true) {
    await env.DB.prepare("UPDATE users SET nickname = ?, avatar = '', updated_at = ? WHERE id = ?")
      .bind(nickname, now, user.id)
      .run();
  } else {
    await env.DB.prepare("UPDATE users SET nickname = ?, updated_at = ? WHERE id = ?")
      .bind(nickname, now, user.id)
      .run();
  }
  return { user: await loadMe(env, user.id) };
}

/** 上传并设置当前用户的头像（走同一图床，key 前缀 avatars/） */
async function uploadAvatar(request, env) {
  const { user } = await requireAuth(request, env);
  // 登录用户每天最多更换 20 次头像，避免接口被用来无限写入图片存储
  if (env.MEDIA && typeof env.MEDIA.get === "function") {
    const day = new Date(Date.now() + 8 * 3600 * 1000).toISOString().slice(0, 10);
    const key = "av_up:" + day + ":" + user.id;
    const used = Number((await env.MEDIA.get(key)) || 0);
    if (used >= AVATAR_UPLOAD_DAILY) throw new HttpError(429, "今天更换头像次数过多，请明天再试");
    try {
      await env.MEDIA.put(key, String(used + 1), { expirationTtl: 60 * 60 * 30 });
    } catch {
      /* 计数失败不阻塞 */
    }
  }
  const { bytes, kind } = await readUploadedImage(request, env);
  const key = buildAvatarKey(kind.ext);
  await putMedia(env, key, bytes, kind);
  const url = `/api/media/${key}`;
  await env.DB.prepare("UPDATE users SET avatar = ?, updated_at = ? WHERE id = ?").bind(url, Date.now(), user.id).run();
  return { avatar: url, url, size: bytes.byteLength, type: kind.mime, user: await loadMe(env, user.id) };
}

export const __test = { PLANS, allowedOrigin, adminUploadMedia, creatorItemsFromBody, creatorSubmissionView, creatorContactFromBody, creatorPointsFromBody, CREATOR_POINTS_MIN, CREATOR_POINTS_MAX, validateTemplateBody, validatePlatformFields, platformPresetView, ADVOCATE_LEVELS, ADVOCATE_RATE, ADVOCATE_CHANNEL_OPTIONS, ADVOCATE_AUDIENCE_OPTIONS, advocateLevelOf, validateAdvocateFields, recordAdvocateCommission, clawbackAdvocateCommission, syncAdvocateLevel, advocateMonthRangeMs, defaultSettlementMonth, normalizeRedeemCode, formatRedeemCode };
