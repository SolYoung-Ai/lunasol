// 共创计划（Advocate Program）测试：真实 SQLite 模拟 D1 + mock 一人付
// 覆盖：加入校验、邀请码绑定、佣金比例与幂等、退款扣回、等级只升不降、月结生成/打款/撤回、权限
import { test, afterEach } from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createHash, createHmac } from "node:crypto";
import { handleRequest, __test } from "../src/app.js";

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

function makeEnv() {
  const { DB, db } = makeD1();
  return {
    db,
    env: {
      __db: db,
      DB,
      MEDIA: { async get() { return null; }, async put() {} },
      SITE_URL: "https://lunasol.work",
      SITE_ORIGINS: "https://lunasol.work",
      ADMIN_EMAILS: "admin@test.local",
      AUTH_SECRET: "test-secret",
      opcpay_api_key: "key-points",
      opcpay_forever_api_key: "key-forever",
    },
  };
}

const sha256 = (t) => createHash("sha256").update(t).digest("hex");
function seedUser(env, { email = "u@test.local", points = 0, forever = 0, password = "" } = {}) {
  const now = Date.now();
  const info = env.__db
    .prepare("INSERT INTO users (email, points, forever, password_hash, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)")
    .run(email, points, forever, password, now, now);
  const id = Number(info.lastInsertRowid);
  const token = "tok_" + id + "_" + "x".repeat(24);
  env.__db.prepare("INSERT INTO sessions (token_hash, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)").run(sha256(token), id, now, now + 86400000);
  return { id, token, email };
}
function seedProfile(env, userId, { code = "TEST01", level = 1, status = "active", email = "a@test.local" } = {}) {
  const now = Date.now();
  const info = env.__db
    .prepare(
      `INSERT INTO advocate_profiles (user_id, code, level, status, real_name, contact_email, contact_phone, alipay_account, alipay_name, joined_at, updated_at)
       VALUES (?, ?, ?, ?, '测试', ?, '13800000000', 'alipay@test', '测试', ?, ?)`,
    )
    .run(userId, code, level, status, email, now, now);
  return Number(info.lastInsertRowid);
}
function seedPaidOrder(env, userId, { id, priceCents = 1000, name = "入门积分包", paidAt = Date.now() } = {}) {
  const now = Date.now();
  env.__db
    .prepare(
      `INSERT INTO orders (id, user_id, plan_id, name, price_cents, points, forever, status, created_at, paid_at, provider, channel)
       VALUES (?, ?, 'oc_sku_100', ?, ?, 100, 0, 'paid', ?, ?, 'opcpay', 'points')`,
    )
    .run(id, userId, name, priceCents, now, paidAt);
  return env.__db.prepare("SELECT * FROM orders WHERE id = ?").get(id);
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

/* ---------------- mock 一人付（仅支付成功记佣金链路需要） ---------------- */
const POINTS_PRODUCT = {
  capability_status: "ENABLED",
  product_name: "LunaSol 积分",
  billing_mode: "QUANTITY",
  quota_unit: "POINT",
  charging_options: [
    { sku_id: "sku_100", plan_id: "p1", display_name: "入门积分包", billing_mode: "QUANTITY", price: "10.00", currency: "CNY", price_version: 1, entitlement_rule: "QUOTA", quota_unit: "POINT", quota_amount: 100 },
  ],
};
const CAPS = {
  api_version: "1.1",
  provider_configured: true,
  capabilities: { purchase_entry: true, entitlement_query: true, consumption: true, transaction_query: true },
  webhook_events: [],
  limitations: [],
};
let savedFetch = null;
function installOpcpayMock() {
  const state = {
    tx: async () => ({ status: "PENDING", trade_no: null, checked_at: null }),
    access: async () => ({ decision: "ALLOW", access_granted: true, quota_unit: "POINT", remaining: 100 }),
  };
  savedFetch = globalThis.fetch;
  globalThis.fetch = async (url, init = {}) => {
    const u = String(url);
    const prefix = "https://ai6666.com/opcpay/api/pay/v1";
    if (!u.startsWith(prefix)) throw new Error("unexpected fetch: " + u);
    const p = u.slice(prefix.length);
    const body = init.body ? JSON.parse(init.body) : undefined;
    const json = (data, status = 200) => new Response(JSON.stringify(data), { status, headers: { "Content-Type": "application/json" } });
    if (p === "/capabilities") return json(CAPS);
    if (p === "/product") return json(POINTS_PRODUCT);
    if (p === "/access") return json(await state.access(body));
    if (p === "/transactions/query") return json(await state.tx(body));
    if (p === "/purchase") {
      return json({
        status: "READY",
        idempotency_key: body.idempotency_key,
        purchase_url: "https://pay.example/alipay",
        purchase_qr_code: "https://pay.example/qr.png",
        expire_time: "2026-12-29 23:59:59",
      });
    }
    return json({ error: "not found" }, 404);
  };
  return { state, restore: () => (globalThis.fetch = savedFetch) };
}
let mock = null;
afterEach(() => {
  if (mock) mock.restore();
  mock = null;
});

test("CORS 预检允许 PATCH（后台推广者权限/备注、兑换码作废与共创资料保存）", async () => {
  const { env } = makeEnv();
  const res = await handleRequest(
    new Request("https://api.test/api/admin/advocates/1", {
      method: "OPTIONS",
      headers: {
        Origin: "https://lunasol.work",
        "Access-Control-Request-Method": "PATCH",
        "Access-Control-Request-Headers": "authorization,content-type",
      },
    }),
    env,
  );
  assert.equal(res.status, 204);
  assert.equal(res.headers.get("Access-Control-Allow-Origin"), "https://lunasol.work");
  assert.match(res.headers.get("Access-Control-Allow-Methods") || "", /\bPATCH\b/);
  // 预检响应不能被缓存（否则旧 Allow-Methods 会继续被浏览器/代理使用）
  assert.match(res.headers.get("Cache-Control") || "", /no-store/);
  assert.match(res.headers.get("Vary") || "", /Access-Control-Request-Method/);
  assert.equal(res.headers.get("Access-Control-Max-Age"), "600");
});

test("写操作兼容 POST：后台推广者权限/备注、共创资料保存（旧预检缓存只认 POST）", async () => {
  const { env, db } = makeEnv();
  const admin = seedUser(env, { email: "admin@test.local" });
  const u = seedUser(env, { email: "adv@test.local" });
  const joined = await call(env, "POST", "/api/advocate/join", {
    token: u.token,
    body: { realName: "李四", contactEmail: "adv@test.local", contactWechat: "wx1", alipayAccount: "li@alipay.com", alipayName: "李四" },
  });
  assert.equal(joined.status, 201);
  const pid = joined.data.profile.id;

  // 用户端保存资料用 POST
  let r = await call(env, "POST", "/api/advocate", {
    token: u.token,
    body: { realName: "李四", contactEmail: "adv@test.local", contactWechat: "wx1", alipayAccount: "new@alipay.com", alipayName: "李四" },
  });
  assert.equal(r.status, 200);
  assert.equal(r.data.profile.alipayAccount, "new@alipay.com");

  // 后台调整等级/状态/备注用 POST（PATCH 仍可用）
  r = await call(env, "POST", `/api/admin/advocates/${pid}`, { token: admin.token, body: { level: 2, adminNote: "POST 修改" } });
  assert.equal(r.status, 200);
  assert.equal(db.prepare("SELECT level, admin_note FROM advocate_profiles WHERE id = ?").get(pid).level, 2);
  r = await call(env, "POST", `/api/admin/advocates/${pid}`, { token: admin.token, body: { status: "frozen" } });
  assert.equal(r.status, 200);
  assert.equal(db.prepare("SELECT status FROM advocate_profiles WHERE id = ?").get(pid).status, "frozen");
  r = await call(env, "PATCH", `/api/admin/advocates/${pid}`, { token: admin.token, body: { status: "active" } });
  assert.equal(r.status, 200);
  // 未登录仍 401
  assert.equal((await call(env, "POST", `/api/admin/advocates/${pid}`, { body: { level: 1 } })).status, 401);
});

test("共创计划：加入校验、生成邀请码、重复加入与邀请码查询", async () => {
  const { env } = makeEnv();
  assert.equal((await call(env, "GET", "/api/advocate")).status, 401);
  const u = seedUser(env, { email: "adv@test.local" });
  let r = await call(env, "GET", "/api/advocate", { token: u.token });
  assert.equal(r.status, 200);
  assert.equal(r.data.joined, false);
  assert.deepEqual(r.data.levels.map((x) => [x.level, x.name, x.rate, x.threshold]), [
    [1, "Explorer", 30, 0],
    [2, "KOC", 40, 10],
    [3, "KOL", 50, 30],
  ]);

  const base = { realName: "张三", contactEmail: "adv@test.local", contactPhone: "13800000000", alipayAccount: "zhang@alipay.com", alipayName: "张三" };
  // 缺姓名 / 联系方式全空 / 邮箱错误 / 支付宝账号缺失
  assert.equal((await call(env, "POST", "/api/advocate/join", { token: u.token, body: { ...base, realName: "" } })).status, 400);
  assert.equal((await call(env, "POST", "/api/advocate/join", { token: u.token, body: { ...base, contactPhone: "", contactWechat: "" } })).status, 400);
  assert.equal((await call(env, "POST", "/api/advocate/join", { token: u.token, body: { ...base, contactEmail: "bad" } })).status, 400);
  assert.equal((await call(env, "POST", "/api/advocate/join", { token: u.token, body: { ...base, alipayAccount: "" } })).status, 400);

  r = await call(env, "POST", "/api/advocate/join", { token: u.token, body: { ...base, contactWechat: "wx_abc", channel: "小红书" } });
  assert.equal(r.status, 201);
  assert.equal(r.data.joined, true);
  const code = r.data.profile.code;
  assert.match(code, /^[A-Z2-9]{6}$/);
  assert.equal(r.data.profile.level, 1);
  assert.equal(r.data.profile.rate, 30);
  assert.equal(r.data.profile.status, "active");
  assert.deepEqual(r.data.stats, { invited: 0, effective: 0, pendingCents: 0, settledCents: 0 });

  // 重复加入 409
  assert.equal((await call(env, "POST", "/api/advocate/join", { token: u.token, body: base })).status, 409);
  // 修改收款信息
  r = await call(env, "PATCH", "/api/advocate", { token: u.token, body: { ...base, alipayAccount: "new@alipay.com", alipayQr: "/api/media/covers/2026/12/x.png" } });
  assert.equal(r.status, 200);
  assert.equal(r.data.profile.alipayAccount, "new@alipay.com");
  assert.equal(r.data.profile.alipayQr, "/api/media/covers/2026/12/x.png");
  // 邀请码查询（公开）
  assert.deepEqual((await call(env, "GET", "/api/advocate/code?code=" + code)).data, { valid: true, code });
  assert.deepEqual((await call(env, "GET", "/api/advocate/code?code=ZZZZZZ")).data, { valid: false, code: "ZZZZZZ" });
});

test("注册绑定邀请码：新账号永久归属；无效/自己的邀请码被拒绝；老账号补设密码不绑定", async () => {
  const { env, db } = makeEnv();
  const inviter = seedUser(env, { email: "inviter@test.local" });
  const pid = seedProfile(env, inviter.id, { code: "ABC234", email: "inviter@test.local" });

  const seedCode = (email, code = "123456") => {
    const now = Date.now();
    const hash = createHmac("sha256", env.AUTH_SECRET).update(`login:${email}:${code}`).digest("hex");
    db.prepare("INSERT INTO email_codes (email, code_hash, scene, used, created_at, expires_at) VALUES (?, ?, 'login', 0, ?, ?)").run(email, hash, now, now + 600000);
  };

  // 无效邀请码：400 且验证码仍可用（不被消耗）
  seedCode("new1@test.local");
  let r = await call(env, "POST", "/api/auth/register", { body: { email: "new1@test.local", code: "123456", password: "abc12345", ref: "NOPE99" } });
  assert.equal(r.status, 400);
  assert.match(r.data.error, /邀请码/);
  assert.equal(db.prepare("SELECT used FROM email_codes WHERE email = 'new1@test.local'").get().used, 0);
  // 用同一验证码正常注册（带有效邀请码）
  r = await call(env, "POST", "/api/auth/register", { body: { email: "new1@test.local", code: "123456", password: "abc12345", ref: "abc234" } });
  assert.equal(r.status, 200);
  const newId = db.prepare("SELECT id FROM users WHERE email = 'new1@test.local'").get().id;
  const ref = db.prepare("SELECT * FROM advocate_referrals WHERE invited_user_id = ?").get(newId);
  assert.equal(ref.inviter_id, pid);
  assert.equal(ref.code, "ABC234");

  // 自己的邮箱不能用自己邀请码：拒绝
  const inviter2 = seedUser(env, { email: "inviter2@test.local" });
  seedProfile(env, inviter2.id, { code: "DEF345", email: "inviter2@test.local" });
  seedCode("inviter@test.local");
  r = await call(env, "POST", "/api/auth/register", { body: { email: "inviter@test.local", code: "123456", password: "abc12345", ref: "ABC234" } });
  assert.equal(r.status, 400);
  assert.match(r.data.error, /自己的邀请码/);
  // 老账号（无密码种子用户）补设密码：即使带有效邀请码也不补绑邀请关系
  seedCode("inviter@test.local");
  r = await call(env, "POST", "/api/auth/register", { body: { email: "inviter@test.local", code: "123456", password: "abc12345", ref: "DEF345" } });
  assert.equal(r.status, 200);
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM advocate_referrals WHERE invited_user_id = ?").get(inviter.id).n, 0);

  // 邀请人被冻结后邀请码失效
  db.prepare("UPDATE advocate_profiles SET status = 'frozen' WHERE id = ?").run(pid);
  seedCode("new2@test.local");
  r = await call(env, "POST", "/api/auth/register", { body: { email: "new2@test.local", code: "123456", password: "abc12345", ref: "ABC234" } });
  assert.equal(r.status, 400);
});

test("佣金：邀请用户支付成功按当前等级比例记佣（30%），幂等不重复，冻结不记", async () => {
  const { env, db } = makeEnv();
  mock = installOpcpayMock();
  const inviter = seedUser(env, { email: "inviter@test.local" });
  const pid = seedProfile(env, inviter.id, { code: "ABC234", email: "inviter@test.local" });
  const buyer = seedUser(env, { email: "buyer@test.local" });
  db.prepare("INSERT INTO advocate_referrals (inviter_id, invited_user_id, code, created_at) VALUES (?, ?, 'ABC234', ?)").run(pid, buyer.id, Date.now());

  const order = await call(env, "POST", "/api/orders", { token: buyer.token, body: { planId: "oc_sku_100" } });
  assert.equal(order.status, 200);
  const orderId = order.data.orderId;

  // PENDING 不记佣
  let o = await call(env, "GET", "/api/orders/" + orderId, { token: buyer.token });
  assert.equal(o.data.status, "pending");
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM advocate_commissions").get().n, 0);

  // PAID → 记佣 1000 分 * 30% = 300 分
  db.prepare("UPDATE orders SET tx_fetched_at = 0 WHERE id = ?").run(orderId);
  mock.state.tx = async () => ({ status: "PAID", trade_no: "T1", checked_at: "2026-12-29T05:00:00Z" });
  o = await call(env, "GET", "/api/orders/" + orderId, { token: buyer.token });
  assert.equal(o.data.status, "paid");
  const c = db.prepare("SELECT * FROM advocate_commissions WHERE order_id = ?").get(orderId);
  assert.ok(c);
  assert.equal(c.inviter_id, pid);
  assert.equal(c.buyer_id, buyer.id);
  assert.equal(c.rate, 30);
  assert.equal(c.order_amount, 1000);
  assert.equal(c.amount, 300);
  assert.equal(c.status, "pending");

  // 重复调用记录函数：幂等
  await __test.recordAdvocateCommission(env, db.prepare("SELECT * FROM orders WHERE id = ?").get(orderId));
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM advocate_commissions WHERE order_id = ?").get(orderId).n, 1);

  // 推广者看板
  let d = await call(env, "GET", "/api/advocate", { token: inviter.token });
  assert.equal(d.data.stats.invited, 1);
  assert.equal(d.data.stats.effective, 1);
  assert.equal(d.data.stats.pendingCents, 300);
  assert.equal(d.data.commissions.length, 1);
  assert.equal(d.data.commissions[0].buyer, "b***@test.local");
  assert.equal(d.data.referrals[0].effective, true);

  // 冻结后新订单不记佣金（邀请关系保留）
  db.prepare("UPDATE advocate_profiles SET status = 'frozen' WHERE id = ?").run(pid);
  const order2 = await call(env, "POST", "/api/orders", { token: buyer.token, body: { planId: "oc_sku_100" } });
  db.prepare("UPDATE orders SET status = 'paid', paid_at = ? WHERE id = ?").run(Date.now(), order2.data.orderId);
  await __test.recordAdvocateCommission(env, db.prepare("SELECT * FROM orders WHERE id = ?").get(order2.data.orderId));
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM advocate_commissions WHERE order_id = ?").get(order2.data.orderId).n, 0);
  // 冻结账号看板仍可查看已产生佣金
  d = await call(env, "GET", "/api/advocate", { token: inviter.token });
  assert.equal(d.data.profile.status, "frozen");
  assert.equal(d.data.stats.pendingCents, 300);
});

test("等级：有效成交 ≥10 升 KOC（40%）、≥30 升 KOL（50%）且只升不降；后续订单按新等级记佣", async () => {
  const { env, db } = makeEnv();
  const inviter = seedUser(env, { email: "inv@test.local" });
  const pid = seedProfile(env, inviter.id, { code: "LVL234", email: "inv@test.local" });

  let seq = 0;
  const addEffective = async (count) => {
    const now = Date.now();
    for (let i = 0; i < count; i++) {
      const tag = now + "_" + seq++;
      const u = seedUser(env, { email: `b${tag}@test.local` });
      db.prepare("INSERT INTO advocate_referrals (inviter_id, invited_user_id, code, created_at) VALUES (?, ?, 'LVL234', ?)").run(pid, u.id, now);
      const od = seedPaidOrder(env, u.id, { id: "LV" + tag });
      await __test.recordAdvocateCommission(env, od);
      assert.equal(od.status, "paid");
    }
  };
  await addEffective(9);
  let p = db.prepare("SELECT level FROM advocate_profiles WHERE id = ?").get(pid);
  assert.equal(p.level, 1);
  // 第 10 个有效成交 → 升 L2
  await addEffective(1);
  p = db.prepare("SELECT level FROM advocate_profiles WHERE id = ?").get(pid);
  assert.equal(p.level, 2);
  // L2 后的新订单按 40% 记佣：1000 * 40% = 400
  const buyer = seedUser(env, { email: "l2buyer@test.local" });
  db.prepare("INSERT INTO advocate_referrals (inviter_id, invited_user_id, code, created_at) VALUES (?, ?, 'LVL234', ?)").run(pid, buyer.id, Date.now());
  const o2 = seedPaidOrder(env, buyer.id, { id: "LVL2ORD" });
  await __test.recordAdvocateCommission(env, o2);
  const c2 = db.prepare("SELECT * FROM advocate_commissions WHERE order_id = 'LVL2ORD'").get();
  assert.equal(c2.rate, 40);
  assert.equal(c2.amount, 400);

  // 补到 30 个有效成交 → 升 L3，新订单 50%
  await addEffective(19);
  p = db.prepare("SELECT level FROM advocate_profiles WHERE id = ?").get(pid);
  assert.equal(p.level, 3);
  const buyer3 = seedUser(env, { email: "l3buyer@test.local" });
  db.prepare("INSERT INTO advocate_referrals (inviter_id, invited_user_id, code, created_at) VALUES (?, ?, 'LVL234', ?)").run(pid, buyer3.id, Date.now());
  const o3 = seedPaidOrder(env, buyer3.id, { id: "LVL3ORD" });
  await __test.recordAdvocateCommission(env, o3);
  const c3 = db.prepare("SELECT * FROM advocate_commissions WHERE order_id = 'LVL3ORD'").get();
  assert.equal(c3.rate, 50);
  assert.equal(c3.amount, 500);

  // 订单退款导致有效成交减少：等级不降级
  db.prepare("UPDATE orders SET status = 'refunded' WHERE id = 'LVL3ORD'").run();
  const lvAfter = await __test.syncAdvocateLevel(env, db.prepare("SELECT id, level FROM advocate_profiles WHERE id = ?").get(pid));
  assert.equal(lvAfter, 3);
  assert.equal(db.prepare("SELECT level FROM advocate_profiles WHERE id = ?").get(pid).level, 3);
});

test("退款扣回：待结算佣金作废；已结算订单退款生成负向记录在下期冲抵", async () => {
  const { env, db } = makeEnv();
  const inviter = seedUser(env, { email: "inv@test.local" });
  const pid = seedProfile(env, inviter.id, { code: "RF2345", email: "inv@test.local" });
  const buyer = seedUser(env, { email: "rf@test.local" });
  db.prepare("INSERT INTO advocate_referrals (inviter_id, invited_user_id, code, created_at) VALUES (?, ?, 'RF2345', ?)").run(pid, buyer.id, Date.now());

  const o1 = seedPaidOrder(env, buyer.id, { id: "RF_ORD_1" });
  await __test.recordAdvocateCommission(env, o1);
  // 待结算退款 → void
  db.prepare("UPDATE orders SET status = 'refunded' WHERE id = ?").run(o1.id);
  await __test.clawbackAdvocateCommission(env, o1.id);
  assert.equal(db.prepare("SELECT status FROM advocate_commissions WHERE order_id = ?").get(o1.id).status, "void");

  // 已结算后退款 → clawback 负记录
  const o2 = seedPaidOrder(env, buyer.id, { id: "RF_ORD_2" });
  await __test.recordAdvocateCommission(env, o2);
  db.prepare("UPDATE advocate_commissions SET status = 'settled', settlement_id = 1, settled_at = ? WHERE order_id = ?").run(Date.now(), o2.id);
  db.prepare("UPDATE orders SET status = 'refunded' WHERE id = ?").run(o2.id);
  await __test.clawbackAdvocateCommission(env, o2.id);
  await __test.clawbackAdvocateCommission(env, o2.id); // 幂等
  const cbs = db.prepare("SELECT * FROM advocate_commissions WHERE kind = 'clawback' AND inviter_id = ?").all(pid);
  assert.equal(cbs.length, 1);
  assert.equal(cbs[0].amount, -300);
  assert.equal(cbs[0].status, "pending");
  // 看板待结算含扣回 -300，有效成交不含已退款订单的用户
  const d = await call(env, "GET", "/api/advocate", { token: inviter.token });
  assert.equal(d.data.stats.pendingCents, -300);
  assert.equal(d.data.stats.effective, 0);
});

test("月结：默认上月、生成结算单只结正常账户该月佣金、打款与撤回；冻结账户不结算", async () => {
  const { env, db } = makeEnv();
  const admin = seedUser(env, { email: "admin@test.local" });
  const adminToken = admin.token;
  // 两组推广者：A 正常（两笔上月订单），B 冻结（一笔上月订单），C 本月订单不计入上月结算
  const ua = seedUser(env, { email: "a@test.local" });
  const ub = seedUser(env, { email: "b@test.local" });
  const uc = seedUser(env, { email: "c@test.local" });
  const pa = seedProfile(env, ua.id, { code: "AA2345", email: "a@test.local" });
  const pb = seedProfile(env, ub.id, { code: "BB2345", email: "b@test.local", status: "frozen" });
  const pc = seedProfile(env, uc.id, { code: "CC2345", email: "c@test.local" });

  // 北京时间 2026-11 月：2026-11-01 00:00 +08 = 1793462400000；用函数取区间
  const [start, end] = __test.advocateMonthRangeMs("2026-11");
  const novMid = start + 10 * 86400000;
  const decMid = end + 5 * 86400000;
  const buyerA = seedUser(env, { email: "ba@test.local" });
  const buyerB = seedUser(env, { email: "bb@test.local" });
  const buyerC = seedUser(env, { email: "bc@test.local" });
  for (const [pid, buyer] of [[pa, buyerA], [pb, buyerB], [pc, buyerC]]) {
    db.prepare("INSERT INTO advocate_referrals (inviter_id, invited_user_id, code, created_at) VALUES (?, ?, 'X', ?)").run(pid, buyer.id, novMid);
  }
  const oa1 = seedPaidOrder(env, buyerA.id, { id: "A1", paidAt: novMid });
  const oa2 = seedPaidOrder(env, buyerA.id, { id: "A2", priceCents: 29900, paidAt: novMid + 1000 });
  const ob1 = seedPaidOrder(env, buyerB.id, { id: "B1", paidAt: novMid });
  const oc1 = seedPaidOrder(env, buyerC.id, { id: "C1", paidAt: decMid });
  await __test.recordAdvocateCommission(env, oa1);
  await __test.recordAdvocateCommission(env, oa2);
  await __test.recordAdvocateCommission(env, ob1);
  await __test.recordAdvocateCommission(env, oc1);
  // 冻结账户无新佣金（record 时会跳过）→ 手工给 B 补一条历史 pending 佣金，验证冻结不结算
  db.prepare(
    `INSERT INTO advocate_commissions (inviter_id, buyer_id, order_id, kind, order_name, order_amount, rate, amount, status, created_at, updated_at)
     VALUES (?, ?, 'B_HIST', 'order', '历史积分包', 1000, 30, 300, 'pending', ?, ?)`,
  ).run(pb, buyerB.id, novMid, novMid);

  // 默认结算月份 = 上一个月
  assert.equal(__test.defaultSettlementMonth(Date.UTC(2026, 11, 29, 2, 0, 0)), "2026-11");
  assert.equal(__test.defaultSettlementMonth(Date.UTC(2026, 0, 5, 2, 0, 0)), "2025-12");
  assert.throws(() => __test.advocateMonthRangeMs("2026-13"));

  // 权限：非管理员不可访问后台共创接口
  assert.equal((await call(env, "GET", "/api/admin/advocates", { token: ua.token })).status, 403);
  assert.equal((await call(env, "GET", "/api/admin/advocates")).status, 401);

  // 后台推广者列表与聚合
  let r = await call(env, "GET", "/api/admin/advocates", { token: adminToken });
  assert.equal(r.status, 200);
  assert.equal(r.data.summary.total, 3);
  const rowA = r.data.advocates.find((x) => x.id === pa);
  assert.equal(rowA.stats.invited, 1);
  assert.equal(rowA.stats.effective, 1);
  assert.equal(rowA.stats.pendingCents, 300 + 8970); // 10元*30% + 299元*30%
  assert.equal(rowA.alipayAccount, "alipay@test");

  // 结算列表 2026-11：A 应结 9270，B 冻结也显示待结但不会被生成
  r = await call(env, "GET", "/api/admin/advocate/settlements?month=2026-11", { token: adminToken });
  assert.equal(r.status, 200);
  const itemA = r.data.items.find((x) => x.advocateId === pa);
  assert.equal(itemA.pendingCents, 9270);
  assert.equal(itemA.pendingCount, 2);
  assert.equal(itemA.settlement, null);
  assert.ok(r.data.items.find((x) => x.advocateId === pb));
  assert.ok(!r.data.items.find((x) => x.advocateId === pc)); // 12 月的订单不在 11 月列表

  // 生成 2026-11 全部结算单：只生成 A（B 冻结跳过）
  r = await call(env, "POST", "/api/admin/advocate/settlements", { token: adminToken, body: { month: "2026-11" } });
  assert.equal(r.status, 200);
  assert.equal(r.data.created, 1);
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM advocate_settlements WHERE month = '2026-11'").get().n, 1);
  const st = db.prepare("SELECT * FROM advocate_settlements WHERE inviter_id = ? AND month = '2026-11'").get(pa);
  assert.equal(st.amount, 9270);
  assert.equal(st.order_count, 2);
  assert.equal(st.status, "pending");
  // 对应佣金标记 settled 且关联结算单
  const settledRows = db.prepare("SELECT * FROM advocate_commissions WHERE inviter_id = ? AND status = 'settled'").all(pa);
  assert.equal(settledRows.length, 2);
  assert.ok(settledRows.every((x) => x.settlement_id === st.id));
  // C 的 12 月佣金仍 pending
  assert.equal(db.prepare("SELECT status FROM advocate_commissions WHERE order_id = 'C1'").get().status, "pending");
  // 重复生成：跳过
  r = await call(env, "POST", "/api/admin/advocate/settlements", { token: adminToken, body: { month: "2026-11" } });
  assert.equal(r.data.created, 0);
  assert.ok(r.data.skipped >= 1);

  // 打款 → paid；撤回 → pending
  r = await call(env, "POST", `/api/admin/advocate/settlements/${st.id}/pay`, { token: adminToken, body: { note: "支付宝已转账" } });
  assert.equal(r.status, 200);
  let st2 = db.prepare("SELECT * FROM advocate_settlements WHERE id = ?").get(st.id);
  assert.equal(st2.status, "paid");
  assert.equal(st2.note, "支付宝已转账");
  assert.ok(st2.paid_at > 0);
  // 推广者看板：已结算 9270，待结算 0
  let d = await call(env, "GET", "/api/advocate", { token: ua.token });
  assert.equal(d.data.stats.pendingCents, 0);
  assert.equal(d.data.stats.settledCents, 9270);
  assert.equal(d.data.settlements.length, 1);
  assert.equal(d.data.settlements[0].status, "paid");
  assert.equal(d.data.settlements[0].month, "2026-11");
  // 非法 action
  assert.equal((await call(env, "POST", `/api/admin/advocate/settlements/${st.id}/oops`, { token: adminToken })).status, 400);
  r = await call(env, "POST", `/api/admin/advocate/settlements/${st.id}/reopen`, { token: adminToken });
  assert.equal(r.status, 200);
  st2 = db.prepare("SELECT * FROM advocate_settlements WHERE id = ?").get(st.id);
  assert.equal(st2.status, "pending");
  assert.equal(st2.paid_at, null);

  // 后台佣金明细接口：带推广者与买家信息；非管理员不可访问
  r = await call(env, "GET", "/api/admin/advocate/commissions", { token: adminToken });
  assert.equal(r.status, 200);
  assert.ok(r.data.commissions.length >= 2);
  const sample = r.data.commissions.find((x) => x.inviterId === pa);
  assert.equal(sample.inviterCode, "AA2345");
  assert.equal(r.data.commissions.some((x) => x.buyer), true);
  assert.equal((await call(env, "GET", "/api/admin/advocate/commissions", { token: ua.token })).status, 403);
});

test("后台调整：等级/状态/备注可改，非法值拒绝；等级徽章随 /api/me 返回", async () => {
  const { env, db } = makeEnv();
  const admin = seedUser(env, { email: "admin@test.local" });
  const u = seedUser(env, { email: "adv@test.local" });
  const p = await call(env, "POST", "/api/advocate/join", {
    token: u.token,
    body: { realName: "李四", contactEmail: "adv@test.local", contactWechat: "wx1", alipayAccount: "li@alipay.com", alipayName: "李四" },
  });
  assert.equal(p.status, 201);
  const pid = p.data.profile.id;

  // /api/me 带共创身份（徽章）
  const me = await call(env, "GET", "/api/me", { token: u.token });
  assert.equal(me.status, 200);
  assert.equal(me.data.user.advocate.code, p.data.profile.code);
  assert.equal(me.data.user.advocate.levelName, "Explorer");

  assert.equal((await call(env, "PATCH", `/api/admin/advocates/${pid}`, { token: admin.token, body: { level: 9 } })).status, 400);
  assert.equal((await call(env, "PATCH", `/api/admin/advocates/${pid}`, { token: admin.token, body: { status: "bad" } })).status, 400);
  assert.equal((await call(env, "PATCH", "/api/admin/advocates/99999", { token: admin.token, body: { level: 2 } })).status, 404);
  let r = await call(env, "PATCH", `/api/admin/advocates/${pid}`, { token: admin.token, body: { level: 3, adminNote: "人工复核通过" } });
  assert.equal(r.status, 200);
  let row = db.prepare("SELECT * FROM advocate_profiles WHERE id = ?").get(pid);
  assert.equal(row.level, 3);
  assert.equal(row.admin_note, "人工复核通过");
  // 手动调回 1 后，看板读取时若有效成交不足不会自动升回
  db.prepare("UPDATE advocate_profiles SET level = 1 WHERE id = ?").run(pid);
  const dash = await call(env, "GET", "/api/advocate", { token: u.token });
  assert.equal(dash.data.profile.level, 1);
  // 冻结
  r = await call(env, "PATCH", `/api/admin/advocates/${pid}`, { token: admin.token, body: { status: "frozen" } });
  assert.equal(r.status, 200);
  assert.equal(db.prepare("SELECT status FROM advocate_profiles WHERE id = ?").get(pid).status, "frozen");
});

test("跨月遗留的退款负向扣回：选后续月份结算时一并冲抵，不再永久挂账", async () => {
  const { env, db } = makeEnv();
  const adminToken = seedUser(env, { email: "admin@test.local" }).token;
  const ua = seedUser(env, { email: "a@test.local" });
  const pa = seedProfile(env, ua.id, { code: "DD2345" });
  const buyer = seedUser(env, { email: "buyer@test.local" });
  db.prepare("INSERT INTO advocate_referrals (inviter_id, invited_user_id, code, created_at) VALUES (?, ?, 'DD2345', ?)").run(
    pa,
    buyer.id,
    Date.now() - 100 * 86400000,
  );

  // 历史遗留：较早月份一笔已结算佣金退款后产生的负向扣回 -300，一直 pending 未冲抵
  const oldTs = Date.now() - 60 * 86400000;
  db.prepare(
    `INSERT INTO advocate_commissions (inviter_id, buyer_id, order_id, kind, order_name, order_amount, rate, amount, status, note, created_at, updated_at)
     VALUES (?, ?, NULL, 'clawback', '退款扣回 · 入门积分包', 1000, 30, -300, 'pending', 'clawback:OLD1', ?, ?)`,
  ).run(pa, buyer.id, oldTs, oldTs);

  // 2026-12 两笔订单佣金：+300 与 +8970；净额 = -300 + 300 + 8970 = 8970
  const [start12] = __test.advocateMonthRangeMs("2026-12");
  const decMid = start12 + 10 * 86400000;
  const o1 = seedPaidOrder(env, buyer.id, { id: "D1", priceCents: 1000, paidAt: decMid });
  await __test.recordAdvocateCommission(env, o1);
  // 仅 +300 与 -300 相抵为 0：不生成结算单，负项继续保留等待后续冲抵
  let r = await call(env, "POST", "/api/admin/advocate/settlements", { token: adminToken, body: { month: "2026-12" } });
  assert.equal(r.status, 200);
  assert.equal(r.data.created, 0);
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM advocate_settlements").get().n, 0);
  assert.equal(db.prepare("SELECT status FROM advocate_commissions WHERE kind = 'clawback' AND inviter_id = ?").get(pa).status, "pending");

  const o2 = seedPaidOrder(env, buyer.id, { id: "D2", priceCents: 29900, paidAt: decMid + 1000 });
  await __test.recordAdvocateCommission(env, o2);
  // 预览：跨月负项计入待结净额
  r = await call(env, "GET", "/api/admin/advocate/settlements?month=2026-12", { token: adminToken });
  const item = r.data.items.find((x) => x.advocateId === pa);
  assert.equal(item.pendingCents, 8970);

  // 生成 2026-12 结算单：跨月负项与两笔订单佣金一起结清
  r = await call(env, "POST", "/api/admin/advocate/settlements", { token: adminToken, body: { month: "2026-12" } });
  assert.equal(r.data.created, 1);
  const st = db.prepare("SELECT * FROM advocate_settlements WHERE inviter_id = ? AND month = '2026-12'").get(pa);
  assert.equal(st.amount, 8970);
  assert.equal(st.order_count, 2);
  const cl = db.prepare("SELECT * FROM advocate_commissions WHERE kind = 'clawback' AND inviter_id = ?").get(pa);
  assert.equal(cl.status, "settled");
  assert.equal(cl.settlement_id, st.id);
});
