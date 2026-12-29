// 一人付（opcpay）集成测试：真实 SQLite（node:sqlite）模拟 D1 + mock opcpay HTTP 服务
// 覆盖：套餐映射、购买入口幂等与持久化、支付状态/买断交付、积分核销幂等恢复、余额不足引导、权益合并
import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { handleRequest } from "../src/app.js";
import { createHash } from "node:crypto";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const MIG_DIR = path.join(HERE, "..", "migrations");

function makeD1() {
  const db = new DatabaseSync(":memory:");
  for (const f of readdirSync(MIG_DIR).filter((x) => x.endsWith(".sql")).sort()) {
    db.exec(readFileSync(path.join(MIG_DIR, f), "utf8"));
  }
  const norm = (row) => (row ? { ...row } : row);
  const stmt = (sql, params = []) => ({
    bind(...args) {
      return stmt(sql, args);
    },
    async first() {
      const row = db.prepare(sql).get(...params);
      return row === undefined ? null : norm(row);
    },
    async all() {
      const rows = db.prepare(sql).all(...params);
      return { results: rows.map(norm), success: true };
    },
    async run() {
      const info = db.prepare(sql).run(...params);
      return { success: true, meta: { changes: Number(info.changes || 0), last_row_id: Number(info.lastInsertRowid || 0) } };
    },
    _runSync() {
      const info = db.prepare(sql).run(...params);
      return { success: true, meta: { changes: Number(info.changes || 0), last_row_id: Number(info.lastInsertRowid || 0) } };
    },
  });
  return {
    db,
    DB: {
      prepare(sql) {
        return stmt(sql);
      },
      async batch(stmts) {
        db.exec("BEGIN");
        try {
          const out = stmts.map((s) => s._runSync());
          db.exec("COMMIT");
          return out;
        } catch (e) {
          db.exec("ROLLBACK");
          throw e;
        }
      },
    },
  };
}

function makeKV() {
  const map = new Map();
  return {
    async get(k) {
      return map.has(k) ? map.get(k) : null;
    },
    async put(k, v) {
      map.set(k, String(v));
    },
    async delete(k) {
      map.delete(k);
    },
  };
}

const POINTS_PRODUCT = {
  capability_status: "ENABLED",
  product_name: "LunaSol 积分",
  billing_mode: "QUANTITY",
  quota_unit: "POINT",
  charging_options: [
    { sku_id: "sku_100", plan_id: "p1", display_name: "入门积分包", billing_mode: "QUANTITY", price: "10.00", currency: "CNY", price_version: 1, entitlement_rule: "QUOTA", quota_unit: "POINT", quota_amount: 100 },
    { sku_id: "sku_350", plan_id: "p2", display_name: "进阶积分包", billing_mode: "QUANTITY", price: "30.00", currency: "CNY", price_version: 1, entitlement_rule: "QUOTA", quota_unit: "POINT", quota_amount: 350 },
    { sku_id: "sku_600", plan_id: "p3", display_name: "专业积分包", billing_mode: "QUANTITY", price: "50.00", currency: "CNY", price_version: 1, entitlement_rule: "QUOTA", quota_unit: "POINT", quota_amount: 600 },
  ],
};
const FOREVER_PRODUCT = {
  capability_status: "ENABLED",
  product_name: "LunaSol 永久会员",
  billing_mode: "ONE_TIME",
  charging_options: [
    { sku_id: "sku_forever", plan_id: "pf", display_name: "永久订阅", billing_mode: "ONE_TIME", price: "299.00", currency: "CNY", price_version: 1, entitlement_rule: "PERPETUAL" },
  ],
};
const CAPS = {
  api_version: "1.1",
  provider_configured: true,
  capabilities: {
    purchase_entry: true,
    entitlement_query: true,
    consumption: true,
    purchase_request_query: true,
    purchase_request_list: false,
    consumption_list: false,
    webhooks: false,
    entitlement_monitoring: false,
    transaction_query: true,
    transaction_list: false,
    refund: false,
    refund_query: false,
    bills: false,
    automatic_renewal: false,
    consumption_reversal: false,
  },
  webhook_events: [],
  limitations: [],
};

function makeEnv() {
  const { DB, db } = makeD1();
  return {
    db,
    env: {
      __db: db,
      DB,
      MEDIA: makeKV(),
      SITE_URL: "https://lunasol.work",
      SITE_ORIGINS: "https://lunasol.work",
      ADMIN_EMAILS: "admin@test.local",
      opcpay_api_key: "key-points",
      opcpay_forever_api_key: "key-forever",
    },
  };
}

const json = (data, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { "Content-Type": "application/json", "x-request-id": "req-test" } });

/**
 * mock 一人付服务端：按 Authorization Key 区分项目；各接口行为可在 state 上覆写
 */
function installOpcpayMock() {
  const state = {
    calls: [],
    access: async () => ({ access_granted: true, requires_consumption: true, decision: "ALLOW", quota_unit: "POINT", total: 100, used: 0, remaining: 100 }),
    consume: async (body) => ({ status: "SUCCEEDED", confirmed: true, idempotency_key: body.idempotency_key, consumed: body.amount, quota_unit: "POINT", remaining: 80, consume_order_id: "co-1" }),
    consumption: async () => json({ error: "not found" }, 404),
    purchase: async (body, key) => ({
      status: "READY",
      idempotency_key: body.idempotency_key,
      purchase_url: `https://pay.example/alipay?o=${encodeURIComponent(body.idempotency_key)}&k=${key === "key-forever" ? "f" : "p"}`,
      purchase_qr_code: "https://pay.example/qr.png",
      expire_time: "2026-12-29 23:59:59",
    }),
    tx: async () => ({
      project_id: "proj",
      user_id: "u",
      idempotency_key: "k",
      status: "PENDING",
      trade_no: null,
      checked_at: null,
      status_source: null,
      created_at: "2026-12-29T00:00:00Z",
      fetched_at: new Date().toISOString(),
    }),
  };
  const orig = globalThis.fetch;
  globalThis.fetch = async (url, init = {}) => {
    const u = String(url);
    const prefix = "https://ai6666.com/opcpay/api/pay/v1";
    if (!u.startsWith(prefix)) throw new Error("unexpected fetch in test: " + u);
    const p = u.slice(prefix.length);
    const auth = String((init.headers && init.headers.Authorization) || "");
    const key = auth.replace(/^Bearer\s+/, "");
    const body = init.body ? JSON.parse(init.body) : undefined;
    state.calls.push({ method: init.method || "GET", path: p, key, body });
    const isForever = key === "key-forever";
    if (p === "/capabilities") return json(CAPS);
    if (p === "/product") return json(isForever ? FOREVER_PRODUCT : POINTS_PRODUCT);
    const wrap = async (fn) => {
      const out = await fn(body, key);
      return out instanceof Response ? out : json(out);
    };
    if (p === "/access") return wrap(state.access);
    if (p === "/consume") return wrap(state.consume);
    if (p === "/consumption") return wrap(state.consumption);
    if (p === "/purchase") return wrap(state.purchase);
    if (p === "/transactions/query") return wrap(state.tx);
    return json({ error: "not found" }, 404);
  };
  return { state, restore: () => (globalThis.fetch = orig) };
}

function seedUser(env, { email = "u@test.local", points = 0, forever = 0 } = {}) {
  const now = Date.now();
  const info = env.__db.prepare("INSERT INTO users (email, points, forever, password_hash, created_at, updated_at) VALUES (?, ?, ?, '', ?, ?)").run(email, points, forever, now, now);
  const id = Number(info.lastInsertRowid);
  const token = "tok_" + id + "_" + "x".repeat(24);
  const hash = sha256HexSync(token);
  env.__db.prepare("INSERT INTO sessions (token_hash, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)").run(hash, id, now, now + 86400000);
  return { id, token };
}
function sha256HexSync(text) {
  return createHash("sha256").update(text).digest("hex");
}

function seedTemplate(env, { id = 901, title = "测试模板", points = 20 } = {}) {
  const now = Date.now();
  env.__db
    .prepare("INSERT INTO templates (id, cat, title, tool, points, created, created_at, updated_at) VALUES (?, 'ecommerce', ?, '', ?, '2026-12-29', ?, ?)")
    .run(id, title, points, now, now);
  env.__db.prepare("INSERT INTO template_items (template_id, sort_order, title, image, prompt_zh, created_at, updated_at) VALUES (?, 0, '', '/logo.png', '测试提示词', ?, ?)").run(id, now, now);
  return id;
}

async function call(env, method, pathname, { token, body } = {}) {
  const headers = {};
  if (body !== undefined) headers["Content-Type"] = "application/json";
  if (token) headers.Authorization = "Bearer " + token;
  const res = await handleRequest(
    new Request("https://api.test" + pathname, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) }),
    env,
  );
  let data = null;
  try {
    data = await res.json();
  } catch {
    data = null;
  }
  return { status: res.status, data };
}

let mock;
beforeEach(() => {
  if (mock) mock.restore();
  mock = installOpcpayMock();
});

test("套餐来自一人付 /product：三档积分 + 永久买断，不展示未启用项目", async () => {
  const { env } = makeEnv();
  const r = await call(env, "GET", "/api/catalog");
  assert.equal(r.status, 200);
  const plans = r.data.plans;
  assert.equal(plans.length, 4);
  assert.deepEqual(
    plans.filter((p) => !p.forever).map((p) => [p.id, p.price, p.points, p.provider, p.skuId]),
    [
      ["oc_sku_100", 10, 100, "opcpay", "sku_100"],
      ["oc_sku_350", 30, 350, "opcpay", "sku_350"],
      ["oc_sku_600", 50, 600, "opcpay", "sku_600"],
    ],
  );
  const f = plans.find((p) => p.forever);
  assert.equal(f.provider, "opcpay");
  assert.equal(f.skuId, "sku_forever");
  assert.equal(f.price, 299);
  assert.equal(f.id, "forever");

  // 不把未启用的项目当作可用：永久项目未启用时只保留积分档，反之只保留永久
  const onlyPoints = makeEnv();
  onlyPoints.env.opcpay_forever_api_key = "";
  const r2 = await call(onlyPoints.env, "GET", "/api/catalog");
  assert.deepEqual(r2.data.plans.map((p) => p.skuId), ["sku_100", "sku_350", "sku_600"]);
});

test("购买：服务端落库后再调用 /purchase；忽略客户端伪造用户/价格；超时重试复用同一编号与参数", async () => {
  const { env, db } = makeEnv();
  const u = seedUser(env);
  const r1 = await call(env, "POST", "/api/orders", {
    token: u.token,
    body: { planId: "oc_sku_100", userId: 999, user_id: 999, price: 0.01, points: 9999 },
  });
  assert.equal(r1.status, 200);
  assert.match(r1.data.orderId, /^LS/);
  assert.match(r1.data.payUrl, /pay\.example/);
  const row = db.prepare("SELECT * FROM orders WHERE id = ?").get(r1.data.orderId);
  assert.equal(row.user_id, u.id);
  assert.equal(row.provider, "opcpay");
  assert.equal(row.channel, "points");
  assert.equal(row.sku_id, "sku_100");
  assert.equal(row.price_cents, 1000);
  assert.equal(row.points, 100);
  assert.equal(row.purchase_status, "READY");
  const buyCall = mock.state.calls.find((c) => c.path === "/purchase");
  assert.equal(buyCall.key, "key-points");
  assert.equal(buyCall.body.user_id, "lsu" + u.id);
  assert.equal(buyCall.body.idempotency_key, r1.data.orderId);
  assert.equal(buyCall.body.sku_id, "sku_100");
  assert.match(buyCall.body.callback_url, /^https:\/\/lunasol\.work\/#\/me\?order=LS/);

  // 相同订单恢复：直接返回已保存的购买入口，不再重复调用 /purchase
  const before = mock.state.calls.filter((c) => c.path === "/purchase").length;
  const r2 = await call(env, "POST", "/api/orders", { token: u.token, body: { planId: "oc_sku_100", orderId: r1.data.orderId } });
  assert.equal(r2.status, 200);
  assert.equal(r2.data.payUrl, r1.data.payUrl);
  assert.equal(mock.state.calls.filter((c) => c.path === "/purchase").length, before);

  // 首次 /purchase 网络超时：订单仍保留，重试使用完全相同的编号与参数
  mock.state.purchase = async () => {
    throw new TypeError("network down");
  };
  const r3 = await call(env, "POST", "/api/orders", { token: u.token, body: { planId: "oc_sku_350" } });
  assert.equal(r3.status, 502);
  assert.equal(r3.data.code, "PURCHASE_RETRY");
  const retryOrderId = r3.data.orderId;
  assert.match(retryOrderId, /^LS/);
  const row3 = db.prepare("SELECT * FROM orders WHERE id = ?").get(retryOrderId);
  assert.equal(row3.purchase_status, "UNKNOWN");
  const failedCall = mock.state.calls.filter((c) => c.path === "/purchase").at(-1);
  mock.state.purchase = async (body, key) => ({
    status: "READY",
    idempotency_key: body.idempotency_key,
    purchase_url: `https://pay.example/alipay?o=${body.idempotency_key}`,
    purchase_qr_code: "",
  });
  const r4 = await call(env, "POST", "/api/orders", { token: u.token, body: { planId: "oc_sku_350", orderId: retryOrderId } });
  assert.equal(r4.status, 200);
  assert.equal(r4.data.orderId, retryOrderId);
  const okCall = mock.state.calls.filter((c) => c.path === "/purchase").at(-1);
  assert.deepEqual(okCall.body, failedCall.body);

  // 未登录不能下单 / 未知商品 400
  assert.equal((await call(env, "POST", "/api/orders", { body: { planId: "oc_sku_100" } })).status, 401);
  assert.equal((await call(env, "POST", "/api/orders", { token: u.token, body: { planId: "not-exist" } })).status, 400);
});

test("永久买断：只有验签 PAID 且 access=ALLOW/granted 才交付；交易查询遵守 ≥15 秒间隔", async () => {
  const { env, db } = makeEnv();
  const u = seedUser(env);
  const r = await call(env, "POST", "/api/orders", { token: u.token, body: { planId: "forever" } });
  assert.equal(r.status, 200);
  const orderId = r.data.orderId;
  assert.equal(mock.state.calls.find((c) => c.path === "/purchase").key, "key-forever");

  // 1) 交易状态 PENDING：不交付，且紧接着的查询不会再次调用 transactionQuery
  mock.state.tx = async (body) => ({ project_id: "p", user_id: body.user_id, idempotency_key: body.idempotency_key, status: "PENDING", trade_no: null, checked_at: "2026-12-29T05:00:00Z", status_source: null, created_at: "x", fetched_at: "y" });
  let o = await call(env, "GET", "/api/orders/" + orderId, { token: u.token });
  assert.equal(o.data.status, "pending");
  assert.equal(db.prepare("SELECT forever FROM users WHERE id = ?").get(u.id).forever, 0);
  o = await call(env, "GET", "/api/orders/" + orderId, { token: u.token });
  assert.equal(mock.state.calls.filter((c) => c.path === "/transactions/query").length, 1);
  assert.equal(o.data.status, "pending");

  // 2) PAID 但 access 尚未放行：仍不交付
  db.prepare("UPDATE orders SET tx_fetched_at = 0 WHERE id = ?").run(orderId);
  mock.state.tx = async (body) => ({ project_id: "p", user_id: body.user_id, idempotency_key: body.idempotency_key, status: "PAID", trade_no: "2026122900001", checked_at: "2026-12-29T05:01:00Z", status_source: "ALIPAY_PURCHASE_QUERY_V3", created_at: "x", fetched_at: "y" });
  mock.state.access = async () => ({ decision: "PURCHASE_REQUIRED", access_granted: false, purchase_url: "https://pay.example/forever" });
  o = await call(env, "GET", "/api/orders/" + orderId, { token: u.token });
  assert.equal(o.data.status, "pending");
  assert.equal(db.prepare("SELECT forever FROM users WHERE id = ?").get(u.id).forever, 0);

  // 3) access=ALLOW + access_granted=true：交付永久会员
  mock.state.access = async () => ({ decision: "ALLOW", access_granted: true });
  o = await call(env, "GET", "/api/orders/" + orderId, { token: u.token });
  assert.equal(o.data.status, "paid");
  assert.equal(db.prepare("SELECT forever FROM users WHERE id = ?").get(u.id).forever, 1);
  const callTx = mock.state.calls.find((c) => c.path === "/transactions/query");
  assert.equal(callTx.key, "key-forever");
  assert.equal(callTx.body.idempotency_key, orderId);
});

test("积分核销：站内积分先抵扣一部分，其余从一人付扣；确认后同事务交付解锁", async () => {
  const { env, db } = makeEnv();
  const u = seedUser(env, { points: 10 });
  const tplId = seedTemplate(env, { id: 901, points: 20 });
  mock.state.access = async (body) => ({ access_granted: true, requires_consumption: true, quota_unit: "POINT", total: 100, used: 0, remaining: 100, as_of_time: "t" });
  mock.state.consume = async (body) => ({ status: "SUCCEEDED", confirmed: true, idempotency_key: body.idempotency_key, consumed: body.amount, quota_unit: "POINT", remaining: 90, consume_order_id: "co-1" });
  const r = await call(env, "POST", `/api/templates/${tplId}/unlock`, { token: u.token });
  assert.equal(r.status, 200);
  assert.equal(r.data.ok, true);
  const consumeCall = mock.state.calls.find((c) => c.path === "/consume");
  assert.equal(consumeCall.key, "key-points");
  assert.deepEqual(consumeCall.body, { user_id: "lsu" + u.id, idempotency_key: consumeCall.body.idempotency_key, amount: 10, reason: "解锁模板：测试模板" });
  assert.equal(db.prepare("SELECT 1 AS x FROM unlocks WHERE user_id = ? AND template_id = ?").get(u.id, tplId).x, 1);
  assert.equal(db.prepare("SELECT points FROM users WHERE id = ?").get(u.id).points, 0);
  const row = db.prepare("SELECT * FROM opcpay_consumptions WHERE user_id = ?").get(u.id);
  assert.equal(row.status, "succeeded");
  assert.equal(row.confirmed, 1);
  assert.equal(row.amount, 10);
  assert.equal(row.local_points, 10);
  assert.equal(row.delivery_status, "delivered");
  const accCall = mock.state.calls.find((c) => c.path === "/access");
  assert.equal(accCall.body.amount, 10);

  // 已解锁后再次点击：不重复扣减
  const again = await call(env, "POST", `/api/templates/${tplId}/unlock`, { token: u.token });
  assert.equal(again.status, 200);
  assert.equal(again.data.already, true);
  assert.equal(mock.state.calls.filter((c) => c.path === "/consume").length, 1);
});

test("积分核销：超时/UNKNOWN 不交付；重试按原编号查回结果并只交付一次", async () => {
  const { env, db } = makeEnv();
  const u = seedUser(env, { points: 0 });
  const tplId = seedTemplate(env, { id: 902, points: 20 });
  mock.state.access = async () => ({ access_granted: true, requires_consumption: true, quota_unit: "POINT", total: 100, used: 0, remaining: 100 });
  mock.state.consume = async () => {
    throw new TypeError("socket hang up");
  };
  const r1 = await call(env, "POST", `/api/templates/${tplId}/unlock`, { token: u.token });
  assert.equal(r1.status, 409);
  assert.equal(r1.data.code, "CONSUME_PENDING");
  assert.equal(db.prepare("SELECT 1 AS x FROM unlocks WHERE user_id = ? AND template_id = ?").get(u.id, tplId), undefined);
  const intend = db.prepare("SELECT * FROM opcpay_consumptions WHERE user_id = ?").get(u.id);
  assert.equal(intend.status, "unknown");
  const firstKey = intend.idempotency_key;
  assert.equal(mock.state.calls.filter((c) => c.path === "/consume").length, 1);

  // 重试：先按原编号查询，直接拿到 SUCCEEDED → 交付，不再调用 consume
  mock.state.consumption = async (body) => json({ status: "SUCCEEDED", confirmed: true, idempotency_key: body.idempotency_key, consumed: 20, quota_unit: "POINT", remaining: 80, consume_order_id: "co-2" });
  const r2 = await call(env, "POST", `/api/templates/${tplId}/unlock`, { token: u.token });
  assert.equal(r2.status, 200);
  assert.equal(mock.state.calls.filter((c) => c.path === "/consume").length, 1);
  assert.equal(mock.state.calls.find((c) => c.path === "/consumption").body.idempotency_key, firstKey);
  assert.equal(db.prepare("SELECT 1 AS x FROM unlocks WHERE user_id = ? AND template_id = ?").get(u.id, tplId).x, 1);
  const done = db.prepare("SELECT * FROM opcpay_consumptions WHERE id = ?").get(intend.id);
  assert.equal(done.status, "succeeded");
  assert.equal(done.delivery_status, "delivered");
  assert.equal(db.prepare("SELECT points FROM users WHERE id = ?").get(u.id).points, 0);

  // 再次点击：已解锁，不再产生核销
  const r3 = await call(env, "POST", `/api/templates/${tplId}/unlock`, { token: u.token });
  assert.equal(r3.data.already, true);
  assert.equal(mock.state.calls.filter((c) => c.path === "/consume").length, 1);
});

test("积分核销：查询也未知时用同编号原参数恢复 consume；确认后才交付", async () => {
  const { env, db } = makeEnv();
  const u = seedUser(env);
  const tplId = seedTemplate(env, { id: 903, points: 20 });
  mock.state.access = async () => ({ access_granted: true, requires_consumption: true, quota_unit: "POINT", total: 100, used: 0, remaining: 100 });
  mock.state.consume = async () => ({ status: "PROCESSING", confirmed: false, idempotency_key: "x" });
  const r1 = await call(env, "POST", `/api/templates/${tplId}/unlock`, { token: u.token });
  assert.equal(r1.status, 409);
  assert.equal(db.prepare("SELECT 1 AS x FROM unlocks WHERE user_id = ? AND template_id = ?").get(u.id, tplId), undefined);
  const firstKey = db.prepare("SELECT idempotency_key FROM opcpay_consumptions WHERE user_id = ?").get(u.id).idempotency_key;
  const firstConsume = mock.state.calls.filter((c) => c.path === "/consume")[0].body;

  // 重试：查询仍无确认结果 → 用同一编号/金额/原因再调 consume；这次返回 SUCCEEDED
  mock.state.consume = async (body) => ({ status: "SUCCEEDED", confirmed: true, idempotency_key: body.idempotency_key, consumed: body.amount, quota_unit: "POINT", remaining: 80, consume_order_id: "co-3" });
  const r2 = await call(env, "POST", `/api/templates/${tplId}/unlock`, { token: u.token });
  assert.equal(r2.status, 200);
  const consumes = mock.state.calls.filter((c) => c.path === "/consume");
  assert.equal(consumes.length, 2);
  assert.deepEqual(consumes[1].body, firstConsume);
  assert.equal(consumes[1].body.idempotency_key, firstKey);
  assert.equal(db.prepare("SELECT 1 AS x FROM unlocks WHERE user_id = ? AND template_id = ?").get(u.id, tplId).x, 1);
});

test("余额不足：返回 402 结构化缺口引导购买，不创建核销；明确失败才允许新一次核销", async () => {
  const { env, db } = makeEnv();
  const u = seedUser(env, { points: 5 });
  const tplId = seedTemplate(env, { id: 904, points: 20 });
  mock.state.access = async () => ({ access_granted: false, requires_consumption: true, quota_unit: "POINT", total: 100, used: 95, remaining: 5 });
  const r1 = await call(env, "POST", `/api/templates/${tplId}/unlock`, { token: u.token });
  assert.equal(r1.status, 402);
  assert.equal(r1.data.code, "INSUFFICIENT_POINTS");
  assert.equal(r1.data.need, 20);
  assert.equal(r1.data.have, 10);
  assert.equal(r1.data.shortfall, 10);
  assert.equal(mock.state.calls.filter((c) => c.path === "/consume").length, 0);
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM opcpay_consumptions").get().n, 0);
  assert.equal(db.prepare("SELECT points FROM users WHERE id = ?").get(u.id).points, 5);

  // 额度足够但核销明确失败（余额不足）：标记 failed，允许下次新开核销
  mock.state.access = async () => ({ access_granted: true, requires_consumption: true, quota_unit: "POINT", total: 100, used: 0, remaining: 100 });
  // 真实契约：FAILED 时 confirmed=false（confirmed 仅表示「已确认扣减成功」），reason_code 说明原因
  mock.state.consume = async (body) => ({ status: "FAILED", confirmed: false, idempotency_key: body.idempotency_key, consumed: 0, quota_unit: "POINT", reason_code: "NOW_PAY_QUOTA_INSUFFICIENT", message: "额度不足" });
  const r2 = await call(env, "POST", `/api/templates/${tplId}/unlock`, { token: u.token });
  assert.equal(r2.status, 402);
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM opcpay_consumptions WHERE status = 'failed'").get().n, 1);
  mock.state.consume = async (body) => ({ status: "SUCCEEDED", confirmed: true, idempotency_key: body.idempotency_key, consumed: body.amount, quota_unit: "POINT", remaining: 80, consume_order_id: "co-4" });
  const r3 = await call(env, "POST", `/api/templates/${tplId}/unlock`, { token: u.token });
  assert.equal(r3.status, 200);
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM opcpay_consumptions").get().n, 2);
  const keys = db.prepare("SELECT idempotency_key FROM opcpay_consumptions ORDER BY id").all().map((x) => x.idempotency_key);
  assert.notEqual(keys[0], keys[1]);
});

test("/api/me：积分合并站内 + 支付宝余额；永久会员按 access 放行结果同步", async () => {
  const { env, db } = makeEnv();
  const u = seedUser(env, { points: 10, forever: 0 });
  mock.state.access = async (body, key) => {
    if (key === "key-forever") return { decision: "ALLOW", access_granted: true };
    return { access_granted: true, requires_consumption: true, quota_unit: "POINT", total: 100, used: 40, remaining: 60 };
  };
  const r = await call(env, "GET", "/api/me", { token: u.token });
  assert.equal(r.status, 200);
  assert.equal(r.data.user.points, 70);
  assert.equal(r.data.user.opcpayPoints, 60);
  assert.equal(r.data.user.forever, true);
  assert.equal(r.data.user.opcpay.enabled, true);
  assert.equal(db.prepare("SELECT forever FROM users WHERE id = ?").get(u.id).forever, 1);

  // 未放行（PURCHASE_REQUIRED）时不开放永久会员，并带回官方购买入口
  const u2 = seedUser(env, { email: "u2@test.local", forever: 0 });
  mock.state.access = async (body, key) => {
    if (key === "key-forever") return { decision: "PURCHASE_REQUIRED", access_granted: false, purchase_url: "https://pay.example/forever" };
    return { access_granted: false, requires_consumption: true, quota_unit: "POINT", total: 0, used: 0, remaining: 0 };
  };
  const r2 = await call(env, "GET", "/api/me", { token: u2.token });
  assert.equal(r2.data.user.forever, false);
  assert.equal(r2.data.user.opcpay.forever.granted, false);
  assert.equal(r2.data.user.opcpay.forever.purchaseUrl, "https://pay.example/forever");
});

test("并发重复点击解锁：同一模板只产生一个核销编号，只解锁一次、站内积分只扣一次", async () => {
  const { env, db } = makeEnv();
  const u = seedUser(env, { points: 10 });
  const tplId = seedTemplate(env, { id: 905, points: 20 });
  mock.state.access = async () => ({ access_granted: true, requires_consumption: true, quota_unit: "POINT", total: 100, used: 0, remaining: 100 });
  mock.state.consume = async (body) => {
    await new Promise((r) => setTimeout(r, 30));
    return { status: "SUCCEEDED", confirmed: true, idempotency_key: body.idempotency_key, consumed: body.amount, quota_unit: "POINT", remaining: 90, consume_order_id: "co-5" };
  };
  const [a, b] = await Promise.all([
    call(env, "POST", `/api/templates/${tplId}/unlock`, { token: u.token }),
    call(env, "POST", `/api/templates/${tplId}/unlock`, { token: u.token }),
  ]);
  assert.deepEqual([a.status, b.status].sort(), [200, 200]);
  const rows = db.prepare("SELECT * FROM opcpay_consumptions WHERE user_id = ?").all(u.id);
  assert.equal(rows.length, 1);
  assert.equal(rows[0].status, "succeeded");
  assert.equal(rows[0].delivery_status, "delivered");
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM unlocks WHERE user_id = ? AND template_id = ?").get(u.id, tplId).n, 1);
  assert.equal(db.prepare("SELECT points FROM users WHERE id = ?").get(u.id).points, 0);
  const consumes = mock.state.calls.filter((c) => c.path === "/consume");
  // 可能因为恢复逻辑重发一次 consume，但编号/金额/原因必须完全一致
  for (const c of consumes) assert.equal(c.body.idempotency_key, rows[0].idempotency_key);
});

test("核销回执校验：数量/单位/编号不一致不算确认", async () => {
  const { isConfirmedConsume } = await import("../src/opcpay.js");
  const row = { idempotency_key: "k1", amount: 20, quota_unit: "POINT" };
  const good = { status: "SUCCEEDED", confirmed: true, idempotency_key: "k1", consumed: 20, quota_unit: "POINT" };
  assert.equal(isConfirmedConsume(good, row), true);
  assert.equal(isConfirmedConsume({ ...good, confirmed: false }, row), false);
  assert.equal(isConfirmedConsume({ ...good, consumed: 19 }, row), false);
  assert.equal(isConfirmedConsume({ ...good, idempotency_key: "k2" }, row), false);
  assert.equal(isConfirmedConsume({ ...good, quota_unit: "COUNT" }, row), false);
  assert.equal(isConfirmedConsume({ ...good, status: "PROCESSING" }, row), false);
});

test("积分包支付到账：付款页订单信息 → 验签 PAID 才标记已支付 → /api/me 积分到账 → 可直接用积分解锁模板", async () => {
  const { env, db } = makeEnv();
  const u = seedUser(env, { points: 0 });
  const tplId = seedTemplate(env, { id: 906, points: 30 });
  let remaining = 0; // 支付宝侧积分余额：未付款时为 0
  mock.state.access = async () => ({ access_granted: remaining >= 1, requires_consumption: true, quota_unit: "POINT", total: remaining, used: 0, remaining, as_of_time: "2026-12-29 16:30:00" });
  mock.state.consume = async (body) => {
    remaining -= Number(body.amount);
    return { status: "SUCCEEDED", confirmed: true, idempotency_key: body.idempotency_key, consumed: body.amount, quota_unit: "POINT", remaining, consume_order_id: "co-906" };
  };

  // 1) 下单：落库 + /purchase 返回 READY（二维码/深链只是入口）
  const created = await call(env, "POST", "/api/orders", { token: u.token, body: { planId: "oc_sku_100" } });
  assert.equal(created.status, 200);
  const orderId = created.data.orderId;
  assert.equal(created.data.qr, "https://pay.example/qr.png");
  assert.equal(created.data.expireTime, "2026-12-29 23:59:59");
  // 下单响应直接带回付款页所需字段（名称、金额、积分、状态），前端无需再等一次订单查询
  assert.equal(created.data.name, "入门积分包");
  assert.equal(created.data.price, 10);
  assert.equal(created.data.points, 100);
  assert.equal(created.data.status, "pending");
  assert.equal(created.data.provider, "opcpay");

  // 2) 待支付订单：付款页信息齐全，但未支付；/api/me 积分仍为 0
  mock.state.tx = async (body) => ({ project_id: "proj", user_id: body.user_id, idempotency_key: body.idempotency_key, status: "PENDING", trade_no: null, checked_at: "2026-12-29T07:00:00Z", status_source: null, created_at: "x", fetched_at: "y" });
  let o = await call(env, "GET", "/api/orders/" + orderId, { token: u.token });
  assert.equal(o.status, 200);
  assert.equal(o.data.status, "pending");
  assert.equal(o.data.provider, "opcpay");
  assert.equal(o.data.payUrl, created.data.payUrl);
  assert.equal(o.data.qr, "https://pay.example/qr.png");
  assert.equal(o.data.expireTime, "2026-12-29 23:59:59");
  let me = await call(env, "GET", "/api/me", { token: u.token });
  assert.equal(me.data.user.points, 0);
  assert.equal(me.data.user.orders[0].status, "pending");

  // 3) 支付宝付款完成：交易状态验签为 PAID（即使 access 有延迟，也不把入口当付款凭证）
  mock.state.tx = async (body) => ({ project_id: "proj", user_id: body.user_id, idempotency_key: body.idempotency_key, status: "PAID", trade_no: "2026122900001", checked_at: "2026-12-29T07:01:00Z", status_source: "ALIPAY_PURCHASE_QUERY_V3", created_at: "x", fetched_at: "y" });
  // 强制下一次刷新不再受 15 秒节流限制：清空上次查询时间
  db.prepare("UPDATE orders SET tx_fetched_at = 0 WHERE id = ?").run(orderId);
  o = await call(env, "GET", "/api/orders/" + orderId, { token: u.token });
  assert.equal(o.data.status, "paid");
  assert.equal(o.data.payUrl, "");
  assert.equal(o.data.qr, "");
  assert.equal(db.prepare("SELECT status, alipay_trade_no FROM orders WHERE id = ?").get(orderId).status, "paid");

  // 4) 支付宝权益到账：/api/me 合并余额 = 站内 0 + 一人付 100
  remaining = 100;
  me = await call(env, "GET", "/api/me", { token: u.token });
  assert.equal(me.data.user.points, 100);
  assert.equal(me.data.user.opcpayPoints, 100);
  assert.equal(me.data.user.opcpay.points.remaining, 100);
  assert.equal(me.data.user.orders[0].status, "paid");

  // 5) 用刚到账的积分解锁模板：成功扣 30，余额剩 70，解锁记录落库
  const un = await call(env, "POST", `/api/templates/${tplId}/unlock`, { token: u.token });
  assert.equal(un.status, 200);
  assert.equal(un.data.user.points, 70);
  assert.ok(un.data.user.unlocked.includes(tplId));
  me = await call(env, "GET", "/api/me", { token: u.token });
  assert.equal(me.data.user.points, 70);
  // 核销请求用服务端用户编号与本次解锁金额，不接受客户端参数
  const consumeCall = mock.state.calls.filter((c) => c.path === "/consume").at(-1);
  assert.equal(consumeCall.key, "key-points");
  assert.equal(consumeCall.body.user_id, "lsu" + u.id);
  assert.equal(consumeCall.body.amount, 30);

  // 6) 不打开付款页、只访问个人中心（/api/me?orders=refresh）：最近一笔待支付的一人付订单会被刷新为已支付；
  //    默认的 /api/me（启动时用）不做交易查询，保证首屏速度
  const u3 = seedUser(env, { email: "u3@test.local", points: 0 });
  const c3 = await call(env, "POST", "/api/orders", { token: u3.token, body: { planId: "oc_sku_100" } });
  assert.equal(c3.status, 200);
  const txBefore = mock.state.calls.filter((c) => c.path === "/transactions/query").length;
  const fast = await call(env, "GET", "/api/me", { token: u3.token });
  assert.equal(fast.status, 200);
  assert.equal(fast.data.user.orders[0].status, "pending");
  assert.equal(mock.state.calls.filter((c) => c.path === "/transactions/query").length, txBefore);
  mock.state.tx = async (body) => ({ project_id: "proj", user_id: body.user_id, idempotency_key: body.idempotency_key, status: "PAID", trade_no: "2026122900002", checked_at: "2026-12-29T07:20:00Z", status_source: "ALIPAY_PURCHASE_QUERY_V3", created_at: "x", fetched_at: "y" });
  const me3 = await call(env, "GET", "/api/me?orders=refresh", { token: u3.token });
  assert.equal(me3.data.user.orders[0].id, c3.data.orderId);
  assert.equal(me3.data.user.orders[0].status, "paid");
  assert.equal(db.prepare("SELECT status FROM orders WHERE id = ?").get(c3.data.orderId).status, "paid");

  // 7) 重复点解锁：已解锁不再扣减
  const un2 = await call(env, "POST", `/api/templates/${tplId}/unlock`, { token: u.token });
  assert.equal(un2.status, 200);
  assert.equal(un2.data.already, true);
  assert.equal(remaining, 70);
});
