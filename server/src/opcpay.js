// 一人付（opcpay）服务端 HTTP 客户端（Cloudflare Workers 兼容实现，契约与 npm 包 opcpay@0.3.5 一致）
// 只在服务端使用；API Key 仅从环境变量读取，绝不写入日志、响应或前端
const DEFAULT_BASE = "https://ai6666.com/opcpay/api/pay/v1";

export class OpcpayError extends Error {
  constructor(message, status, code, requestId, retryable, body) {
    super(message);
    this.name = "OpcpayError";
    this.status = status;
    this.code = code || "";
    this.requestId = requestId || "";
    this.retryable = !!retryable;
    this.body = body || null;
  }
}

function opcpayBase(env) {
  const raw = String((env && (env.opcpay_api_base || env.OPCPAY_API_BASE)) || DEFAULT_BASE).replace(/\/+$/, "");
  if (!/^https:\/\//i.test(raw)) throw new Error("opcpay API base must use HTTPS");
  return raw;
}

// 两个 API Key 分别对应「三档积分」与「永久买断」两个项目；任一缺失只关闭对应能力
export function opcpayKeys(env) {
  const points = String((env && env.opcpay_api_key) || "").trim();
  const forever = String((env && env.opcpay_forever_api_key) || "").trim();
  return { points, forever, any: !!(points || forever) };
}

export async function opcpayRequest(env, key, path, body, opts = {}) {
  if (!key) throw new OpcpayError("一人付尚未配置", 503, "not_configured", "", false, null);
  const method = opts.method || (body === undefined ? "GET" : "POST");
  const timeoutMs = Number(opts.timeoutMs) > 0 ? Number(opts.timeoutMs) : 15000;
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  let res;
  try {
    // Workers 不支持 redirect:"error"（需兼容开关），改用 manual 并自行拒绝 3xx：
    // 宁可报错也不跟随重定向，避免把 Authorization 头带到其他地址
    res = await fetch(opcpayBase(env) + path, {
      method,
      redirect: "manual",
      headers: { Authorization: "Bearer " + key, "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: ctrl.signal,
    });
  } catch (e) {
    clearTimeout(timer);
    throw new OpcpayError(
      e && e.name === "AbortError" ? "一人付接口超时" : "一人付接口网络异常",
      0,
      "network_error",
      "",
      true,
      null,
    );
  }
  clearTimeout(timer);
  if (!res.status || (res.status >= 300 && res.status < 400)) {
    throw new OpcpayError("一人付接口返回重定向，已拒绝", res.status || 0, "redirect_not_allowed", "", false, null);
  }
  let data = null;
  try {
    data = await res.json();
  } catch {
    data = null;
  }
  const requestId = res.headers.get("x-request-id") || "";
  if (!data || typeof data !== "object" || Array.isArray(data)) {
    throw new OpcpayError(
      "一人付返回数据格式异常",
      res.status,
      "invalid_response",
      requestId,
      res.status === 429 || res.status >= 500,
      null,
    );
  }
  if (!res.ok) {
    throw new OpcpayError(
      String(data.error || "一人付请求失败"),
      res.status,
      String(data.error_code || ""),
      requestId,
      data.retryable === true || res.status === 429 || res.status >= 500,
      data,
    );
  }
  return data;
}

export const opcpayCapabilities = (env, key, opts) => opcpayRequest(env, key, "/capabilities", undefined, opts);
export const opcpayProduct = (env, key, opts) => opcpayRequest(env, key, "/product", undefined, opts);
export const opcpayAccess = (env, key, userId, amount, opts) =>
  opcpayRequest(env, key, "/access", amount === undefined ? { user_id: userId } : { user_id: userId, amount }, opts);
export const opcpayPurchase = (env, key, input) => opcpayRequest(env, key, "/purchase", input);
export const opcpayPurchaseQuery = (env, key, userId, idempotencyKey) =>
  opcpayRequest(env, key, "/purchase/query", { user_id: userId, idempotency_key: idempotencyKey });
export const opcpayConsume = (env, key, input) => opcpayRequest(env, key, "/consume", input);
export const opcpayConsumption = (env, key, userId, idempotencyKey) =>
  opcpayRequest(env, key, "/consumption", { user_id: userId, idempotency_key: idempotencyKey });
export const opcpayTransactionQuery = (env, key, userId, idempotencyKey) =>
  opcpayRequest(env, key, "/transactions/query", { user_id: userId, idempotency_key: idempotencyKey });

// 稳定的业务用户 ID：取服务端登录账号的内部数字 ID，不接受客户端传入
export function opcpayUserId(userId) {
  return "lsu" + String(userId);
}

const CACHE_PREFIX = "opcpay-cache/v2/";
const inflight = new Map();

// 只读配置缓存（KV）：TTL 内直接返回；过期后回源刷新，回源失败时允许继续使用过期缓存（最多 maxStaleSec），
// 避免一人付短暂抖动导致定价方案退回静态兜底/能力判断失效；同一实例并发请求合并为一次回源
async function cachedJson(env, channel, name, ttlSec, loader, maxStaleSec = 7 * 86400) {
  const kv = env && env.MEDIA;
  const key = CACHE_PREFIX + channel + "/" + name;
  let cached = null;
  if (kv && typeof kv.get === "function") {
    try {
      const hit = await kv.get(key);
      if (hit) {
        const parsed = JSON.parse(hit);
        if (parsed && typeof parsed === "object" && parsed.data && typeof parsed.data === "object") cached = parsed;
      }
    } catch {
      /* 缓存不可用时直接回源 */
    }
  }
  const ageMs = cached && Number(cached.at) ? Date.now() - Number(cached.at) : -1;
  if (cached && ageMs >= 0 && ageMs < ttlSec * 1000) return cached.data;
  const fk = channel + "/" + name;
  if (inflight.has(fk)) return inflight.get(fk);
  const task = (async () => {
    try {
      const val = await loader();
      if (kv && typeof kv.put === "function") {
        try {
          await kv.put(key, JSON.stringify({ at: Date.now(), data: val }), { expirationTtl: Math.max(ttlSec * 2, maxStaleSec) });
        } catch {
          /* 缓存写入失败不影响主流程 */
        }
      }
      return val;
    } catch (e) {
      if (cached && ageMs >= 0 && ageMs < maxStaleSec * 1000) return cached.data;
      throw e;
    } finally {
      inflight.delete(fk);
    }
  })();
  inflight.set(fk, task);
  return task;
}

function channelKey(env, channel) {
  const keys = opcpayKeys(env);
  return channel === "forever" ? keys.forever : keys.points;
}

// 能力与套餐是只读且变化不频繁的配置：套餐缓存 30 分钟、能力缓存 10 分钟，减少对一人付接口的调用和目录接口延迟
export async function opcpayCapabilitiesCached(env, channel) {
  return cachedJson(env, channel, "capabilities", 600, () => opcpayCapabilities(env, channelKey(env, channel)));
}
export async function opcpayProductCached(env, channel) {
  return cachedJson(env, channel, "product", 1800, () => opcpayProduct(env, channelKey(env, channel)));
}

/**
 * 把一人付 `/product` 的套餐映射成前台定价页的方案结构。
 * 只取实际启用（capability_status=ENABLED）且字段完整的套餐，不硬编码 SKU 或价格。
 */
export function plansFromOpcpay(pointsProduct, foreverProduct) {
  const out = [];
  const priceNum = (v) => {
    if (v === null || v === undefined || v === "") return null;
    const n = Number(v);
    return Number.isFinite(n) && n >= 0 ? Math.round(n * 100) / 100 : null;
  };
  if (pointsProduct && pointsProduct.capability_status === "ENABLED" && Array.isArray(pointsProduct.charging_options)) {
    const opts = pointsProduct.charging_options
      .filter(
        (o) =>
          o &&
          o.sku_id &&
          o.entitlement_rule === "QUOTA" &&
          Number(o.quota_amount) > 0 &&
          priceNum(o.price) !== null &&
          (o.quota_unit || pointsProduct.quota_unit || "POINT") === "POINT",
      )
      .sort((a, b) => Number(a.quota_amount) - Number(b.quota_amount));
    for (const o of opts) {
      out.push({
        id: "oc_" + String(o.sku_id),
        name: String(o.display_name || `${o.quota_amount} 积分包`),
        price: priceNum(o.price),
        points: Number(o.quota_amount),
        forever: false,
        provider: "opcpay",
        channel: "points",
        skuId: String(o.sku_id),
      });
    }
  }
  if (foreverProduct && foreverProduct.capability_status === "ENABLED" && Array.isArray(foreverProduct.charging_options)) {
    const opt = foreverProduct.charging_options.find(
      (o) => o && o.sku_id && o.entitlement_rule === "PERPETUAL" && priceNum(o.price) !== null,
    );
    if (opt) {
      out.push({
        id: "forever",
        name: String(opt.display_name || "永久订阅"),
        price: priceNum(opt.price),
        points: 0,
        forever: true,
        provider: "opcpay",
        channel: "forever",
        skuId: String(opt.sku_id),
      });
    }
  }
  return out;
}

/** 核销结果是否可确认交付：必须 SUCCEEDED + confirmed=true + 编号/数量/单位一致 */
export function isConfirmedConsume(res, row) {
  if (!res || res.status !== "SUCCEEDED" || res.confirmed !== true) return false;
  if (String(res.idempotency_key || "") !== String(row.idempotency_key || "")) return false;
  if (Number(res.consumed) !== Number(row.amount)) return false;
  if (res.quota_unit && String(res.quota_unit) !== String(row.quota_unit || "POINT")) return false;
  return true;
}
