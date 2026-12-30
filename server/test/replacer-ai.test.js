// 替换器 AI 精准替换测试：真实 SQLite 模拟 D1 + mock DeepSeek / 一人付 HTTP
// 覆盖：DeepSeek 调用与多处品牌替换、每日 10 次免费、超出 1 积分（站内积分/一人付核销）、积分不足、接口降级兜底、永久会员/管理员不限、配额接口、全局上限
import { test, afterEach } from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createHash, createHmac } from "node:crypto";
import { handleRequest } from "../src/app.js";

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

function makeEnv({ opcpay = false } = {}) {
  const { DB, db } = makeD1();
  const env = {
    __db: db,
    DB,
    MEDIA: { async get() { return null; }, async put() {} },
    SITE_URL: "https://lunasol.work",
    SITE_ORIGINS: "https://lunasol.work",
    ADMIN_EMAILS: "admin@test.local",
    AUTH_SECRET: "test-secret",
    DEEPSEEK_API_KEY: "sk-test-deepseek",
  };
  if (opcpay) env.opcpay_api_key = "key-points";
  return { env, db };
}

const sha256 = (t) => createHash("sha256").update(t).digest("hex");
function seedUser(env, { email = "u@test.local", points = 0, forever = 0 } = {}) {
  const now = Date.now();
  const info = env.__db
    .prepare("INSERT INTO users (email, points, forever, password_hash, created_at, updated_at) VALUES (?, ?, ?, '', ?, ?)")
    .run(email, points, forever, now, now);
  const id = Number(info.lastInsertRowid);
  const token = "tok_" + id + "_" + "x".repeat(24);
  env.__db.prepare("INSERT INTO sessions (token_hash, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)").run(sha256(token), id, now, now + 86400000);
  return { id, token, email };
}
function setUsage(db, day, userId, ip, freeUsed, paidUsed = 0) {
  db.prepare(
    `INSERT INTO replacer_ai_usage (day, user_id, ip, free_used, paid_used, updated_at) VALUES (?, ?, ?, ?, ?, ?)
     ON CONFLICT(day, user_id, ip) DO UPDATE SET free_used = excluded.free_used, paid_used = excluded.paid_used`,
  ).run(day, userId, ip, freeUsed, paidUsed, Date.now());
}
const day = () => new Date(Date.now() + 8 * 3600 * 1000).toISOString().slice(0, 10);

const okProduct = { name: "红润底气茶", fields: { 产品名: "红润底气茶", 品牌: "山野记", 规格: "20袋×10克" } };

async function call(env, method, pathname, { token, body, ip = "1.2.3.4", device, deviceSig } = {}) {
  const headers = { "CF-Connecting-IP": ip };
  if (body !== undefined) headers["Content-Type"] = "application/json";
  if (token) headers.Authorization = "Bearer " + token;
  if (device) {
    headers["X-LS-Device"] = device;
    const sig = deviceSig !== undefined ? deviceSig : createHmac("sha256", String(env.AUTH_SECRET || "")).update(day() + ":" + device).digest("hex");
    if (sig) headers["X-LS-Device-Sig"] = sig;
  }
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
const aiCall = (env, prompt, opts = {}) => call(env, "POST", "/api/replacer/ai", { ...opts, body: { prompt, product: opts.product || okProduct } });

/* ---------------- mock DeepSeek / 一人付 ---------------- */
let savedFetch = null;
afterEach(() => {
  if (savedFetch) globalThis.fetch = savedFetch;
  savedFetch = null;
});
function installMock({ deepseek, opcpayAccess, opcpayConsume } = {}) {
  const state = {
    deepseekCalls: [],
    consumeCalls: [],
    accessCalls: [],
    deepseek: deepseek || (() => JSON.stringify({ edits: [{ old: "LunaSol", new: "山野记", field: "品牌" }] })),
    opcpayAccess: opcpayAccess || (() => ({ access_granted: true, requires_consumption: true, decision: "ALLOW", remaining: 5, total: 5, used: 0, quota_unit: "POINT" })),
    opcpayConsume: opcpayConsume || ((body) => ({ status: "SUCCEEDED", confirmed: true, idempotency_key: body.idempotency_key, consumed: body.amount, quota_unit: "POINT", remaining: 4, consume_order_id: "co-1" })),
  };
  savedFetch = globalThis.fetch;
  globalThis.fetch = async (url, init = {}) => {
    const u = String(url);
    const json = (data, status = 200) => new Response(JSON.stringify(data), { status, headers: { "Content-Type": "application/json" } });
    if (u === "https://api.deepseek.com/chat/completions") {
      const body = JSON.parse(init.body || "{}");
      state.deepseekCalls.push({ auth: init.headers && init.headers.Authorization, body });
      const out = await state.deepseek(body, state.deepseekCalls.length);
      if (out instanceof Response) return out;
      if (out && out.httpError) return new Response(String(out.httpError), { status: out.status || 500 });
      const content = typeof out === "string" ? out : JSON.stringify(out);
      return json({ id: "chatcmpl-test", choices: [{ index: 0, message: { role: "assistant", content } }] });
    }
    if (u.includes("/opcpay/api/") && u.endsWith("/access")) {
      const body = init.body ? JSON.parse(init.body) : {};
      state.accessCalls.push(body);
      return json(await state.opcpayAccess(body, state.accessCalls.length));
    }
    if (u.includes("/opcpay/api/") && u.endsWith("/consume")) {
      const body = JSON.parse(init.body || "{}");
      state.consumeCalls.push(body);
      return json(await state.opcpayConsume(body, state.consumeCalls.length));
    }
    throw new Error("unexpected fetch in test: " + u);
  };
  return state;
}

test("DeepSeek：解析 JSON、多处旧品牌全局替换、免费计次与配额递减", async () => {
  const { env, db } = makeEnv();
  const mock = installMock({
    deepseek: () =>
      JSON.stringify({
        edits: [
          { old: "LunaSol", new: "山野记", field: "品牌" },
          { old: "500g", new: "20袋×10克", field: "规格" },
        ],
      }),
  });
  const prompt = "品牌logo [LunaSol，思源黑体小字左上角]，底部写 LunaSol，角落小字 LunaSol，规格 500g";
  const r = await aiCall(env, prompt, { ip: "5.5.5.5" });
  assert.equal(r.status, 200);
  assert.equal(r.data.source, "ai");
  assert.equal(r.data.model, "deepseek-chat");
  assert.equal(r.data.charged, 0);
  assert.equal(r.data.channel, "free");
  assert.equal(r.data.prompt, "品牌logo [山野记，思源黑体小字左上角]，底部写 山野记，角落小字 山野记，规格 20袋×10克");
  assert.deepEqual(
    r.data.changes.map((c) => [c.field, c.from, c.to]),
    [
      ["品牌", "LunaSol", "山野记"],
      ["规格", "500g", "20袋×10克"],
    ],
  );
  assert.equal(r.data.quota.freeLimit, 10);
  assert.equal(r.data.quota.freeUsed, 1);
  assert.equal(r.data.quota.freeLeft, 9);
  // 请求 DeepSeek 的方式与鉴权
  assert.equal(mock.deepseekCalls.length, 1);
  assert.equal(mock.deepseekCalls[0].auth, "Bearer sk-test-deepseek");
  assert.equal(mock.deepseekCalls[0].body.model, "deepseek-chat");
  assert.equal(mock.deepseekCalls[0].body.response_format.type, "json_object");
  assert.match(mock.deepseekCalls[0].body.messages[1].content, /红润底气茶/);
  // D1 计次
  const row = db.prepare("SELECT * FROM replacer_ai_usage WHERE day = ? AND user_id = 0 AND ip = '5.5.5.5'").get(day());
  assert.equal(row.free_used, 1);
  // 第二次调用 → 剩余 8
  const r2 = await aiCall(env, prompt, { ip: "5.5.5.5" });
  assert.equal(r2.status, 200);
  assert.equal(r2.data.quota.freeLeft, 8);
});

test("匿名用户：同一 IP 每日 10 次免费，第 11 次返回 402 需登录；换 IP 不受影响", async () => {
  const { env, db } = makeEnv();
  const mock = installMock();
  setUsage(db, day(), 0, "6.6.6.6", 10, 0);
  const r = await aiCall(env, "品牌logo [LunaSol，小字]", { ip: "6.6.6.6" });
  assert.equal(r.status, 402);
  assert.equal(r.data.code, "AI_FREE_LIMIT_LOGIN");
  assert.match(r.data.error, /登录/);
  assert.equal(mock.deepseekCalls.length, 0); // 额度用完时不调用模型
  // 另一个 IP 仍可用
  const r2 = await aiCall(env, "品牌logo [LunaSol，小字]", { ip: "7.7.7.7" });
  assert.equal(r2.status, 200);
  assert.equal(r2.data.quota.freeLeft, 9);
});

test("登录用户：免费 10 次后每次扣 1 积分（站内积分优先）；永久会员、管理员不限次", async () => {
  const { env, db } = makeEnv();
  installMock();
  const u = seedUser(env, { email: "u@test.local", points: 3 });
  setUsage(db, day(), u.id, "", 10, 0);
  let r = await aiCall(env, "品牌logo [LunaSol，小字]", { token: u.token });
  assert.equal(r.status, 200);
  assert.equal(r.data.source, "ai");
  assert.equal(r.data.charged, 1);
  assert.equal(r.data.channel, "points");
  assert.equal(r.data.quota.freeLeft, 0);
  assert.equal(r.data.quota.localPoints, 2);
  assert.equal(db.prepare("SELECT points FROM users WHERE id = ?").get(u.id).points, 2);
  assert.equal(db.prepare("SELECT paid_used FROM replacer_ai_usage WHERE day = ? AND user_id = ? AND ip = ''").get(day(), u.id).paid_used, 1);
  r = await aiCall(env, "品牌logo [LunaSol，小字]", { token: u.token });
  assert.equal(r.status, 200);
  assert.equal(db.prepare("SELECT points FROM users WHERE id = ?").get(u.id).points, 1);
  assert.equal(db.prepare("SELECT paid_used FROM replacer_ai_usage WHERE day = ? AND user_id = ? AND ip = ''").get(day(), u.id).paid_used, 2);

  // 永久会员：即使免费次数用完，也不扣积分、不写用量
  const fv = seedUser(env, { email: "vip@test.local", points: 0, forever: 1 });
  setUsage(db, day(), fv.id, "", 10, 5);
  r = await aiCall(env, "品牌logo [LunaSol，小字]", { token: fv.token });
  assert.equal(r.status, 200);
  assert.equal(r.data.charged, 0);
  assert.equal(r.data.channel, "unlimited");
  assert.equal(r.data.quota.unlimited, true);
  assert.equal(db.prepare("SELECT paid_used FROM replacer_ai_usage WHERE day = ? AND user_id = ? AND ip = ''").get(day(), fv.id).paid_used, 5);
  assert.equal(db.prepare("SELECT points FROM users WHERE id = ?").get(fv.id).points, 0);

  // 管理员同样不限
  const admin = seedUser(env, { email: "admin@test.local", points: 0 });
  setUsage(db, day(), admin.id, "", 10, 0);
  r = await aiCall(env, "品牌logo [LunaSol，小字]", { token: admin.token });
  assert.equal(r.status, 200);
  assert.equal(r.data.charged, 0);
  assert.equal(r.data.channel, "unlimited");
});

test("站内积分为 0 时通过一人付积分核销 1 点；幂等键按天+序号固定", async () => {
  const { env, db } = makeEnv({ opcpay: true });
  const mock = installMock();
  const u = seedUser(env, { email: "opc@test.local", points: 0 });
  setUsage(db, day(), u.id, "", 10, 0);
  let r = await aiCall(env, "品牌logo [LunaSol，小字]", { token: u.token });
  assert.equal(r.status, 200);
  assert.equal(r.data.charged, 1);
  assert.equal(r.data.channel, "opcpay");
  assert.equal(mock.consumeCalls.length, 1);
  const c1 = mock.consumeCalls[0];
  assert.equal(c1.amount, 1);
  assert.equal(c1.user_id, "lsu" + u.id);
  assert.equal(c1.idempotency_key, "rpl-" + u.id + "-" + day().replace(/-/g, "") + "-1");
  assert.equal(db.prepare("SELECT points FROM users WHERE id = ?").get(u.id).points, 0);
  assert.equal(db.prepare("SELECT paid_used FROM replacer_ai_usage WHERE day = ? AND user_id = ? AND ip = ''").get(day(), u.id).paid_used, 1);
  // 再调一次：序号递增
  r = await aiCall(env, "品牌logo [LunaSol，小字]", { token: u.token });
  assert.equal(r.status, 200);
  assert.equal(mock.consumeCalls[1].idempotency_key, "rpl-" + u.id + "-" + day().replace(/-/g, "") + "-2");
});

test("积分不足：返回 402 AI_NEED_POINTS 且不调用模型；一人付核销失败同为积分不足", async () => {
  const { env, db } = makeEnv({ opcpay: true });
  const mock = installMock({
    opcpayAccess: () => ({ access_granted: false, decision: "PURCHASE_REQUIRED", remaining: 0 }),
  });
  const u = seedUser(env, { email: "poor@test.local", points: 0 });
  setUsage(db, day(), u.id, "", 10, 0);
  const r = await aiCall(env, "品牌logo [LunaSol，小字]", { token: u.token });
  assert.equal(r.status, 402);
  assert.equal(r.data.code, "AI_NEED_POINTS");
  assert.equal(r.data.need, 1);
  assert.equal(r.data.have, 0);
  assert.equal(mock.deepseekCalls.length, 0);

  // 一人付余额够但 /consume 明确失败（余额不足）→ 402，不返回 AI 结果
  const mock2 = installMock({
    opcpayAccess: () => ({ access_granted: true, requires_consumption: true, decision: "ALLOW", remaining: 3 }),
    opcpayConsume: () => ({ status: "FAILED", confirmed: false, message: "余额不足", reason_code: "QUOTA_INSUFFICIENT" }),
  });
  const r2 = await aiCall(env, "品牌logo [LunaSol，小字]", { token: u.token });
  assert.equal(r2.status, 402);
  assert.equal(r2.data.code, "AI_NEED_POINTS");
  assert.equal(mock2.consumeCalls.length, 1);
  assert.equal(db.prepare("SELECT paid_used FROM replacer_ai_usage WHERE day = ? AND user_id = ? AND ip = ''").get(day(), u.id).paid_used, 0);
});

test("模型失败/无有效改动：回退本地规则，不占免费次数也不扣积分", async () => {
  const { env, db } = makeEnv();
  const mock = installMock({ deepseek: () => ({ httpError: "Internal Server Error", status: 500 }) });
  const prompt = "品牌logo [LunaSol，思源黑体小字左上角]，规格 500g";
  let r = await aiCall(env, prompt, { ip: "8.8.8.8" });
  assert.equal(r.status, 200);
  assert.equal(r.data.source, "fallback");
  assert.equal(r.data.model, "local");
  assert.equal(r.data.charged, 0);
  assert.match(r.data.prompt, /品牌logo \[山野记，思源黑体小字左上角\]/);
  assert.ok(!r.data.prompt.includes("LunaSol"));
  assert.ok(r.data.prompt.includes("20袋×10克"));
  assert.equal(r.data.quota.freeLeft, 10);
  const usageRow = db.prepare("SELECT free_used FROM replacer_ai_usage WHERE day = ? AND user_id = 0 AND ip = '8.8.8.8'").get(day());
  assert.ok(!usageRow || usageRow.free_used === 0);
  assert.ok(mock.deepseekCalls.length >= 1);

  // DeepSeek 返回非 JSON 同样降级
  installMock({ deepseek: () => "not json at all" });
  r = await aiCall(env, prompt, { ip: "8.8.8.8" });
  assert.equal(r.status, 200);
  assert.equal(r.data.source, "fallback");
  assert.equal(r.data.quota.freeLeft, 10);

  // 恢复后：仍是第一次免费名额
  installMock();
  r = await aiCall(env, "品牌logo [LunaSol，小字]", { ip: "8.8.8.8" });
  assert.equal(r.status, 200);
  assert.equal(r.data.source, "ai");
  assert.equal(r.data.quota.freeLeft, 9);
});

test("配额接口：匿名/登录/永久会员返回不同状态", async () => {
  const { env, db } = makeEnv();
  installMock({ deepseek: () => JSON.stringify({ prompt: "品牌logo [山野记，小字]" }) });
  let r = await call(env, "GET", "/api/replacer/ai/quota", { ip: "9.9.9.9" });
  assert.equal(r.status, 200);
  assert.deepEqual(
    { freeLimit: r.data.freeLimit, freeLeft: r.data.freeLeft, pricePoints: r.data.pricePoints, loggedIn: r.data.loggedIn, unlimited: r.data.unlimited, available: r.data.available },
    { freeLimit: 10, freeLeft: 10, pricePoints: 1, loggedIn: false, unlimited: false, available: true },
  );
  // 用一次后
  await aiCall(env, "品牌logo [LunaSol，小字]", { ip: "9.9.9.9" });
  r = await call(env, "GET", "/api/replacer/ai/quota", { ip: "9.9.9.9" });
  assert.equal(r.data.freeLeft, 9);
  // 登录用户
  const u = seedUser(env, { email: "q@test.local", points: 7 });
  r = await call(env, "GET", "/api/replacer/ai/quota", { token: u.token });
  assert.equal(r.data.loggedIn, true);
  assert.equal(r.data.localPoints, 7);
  assert.equal(r.data.freeLeft, 10);
  // 永久会员
  const fv = seedUser(env, { email: "qvip@test.local", forever: 1 });
  r = await call(env, "GET", "/api/replacer/ai/quota", { token: fv.token });
  assert.equal(r.data.unlimited, true);
  assert.equal(r.data.loggedIn, true);
  // 未配置模型
  const bare = makeEnv().env;
  bare.DEEPSEEK_API_KEY = "";
  r = await call(bare, "GET", "/api/replacer/ai/quota");
  assert.equal(r.data.available, false);
});

test("参数校验、未配置模型 503 与全站每日上限 429", async () => {
  const noModel = makeEnv().env;
  noModel.DEEPSEEK_API_KEY = "";
  const r0 = await aiCall(noModel, "品牌logo [LunaSol，小字]");
  assert.equal(r0.status, 503);

  const { env, db } = makeEnv();
  installMock();
  assert.equal((await aiCall(env, "   ")).status, 400);
  assert.equal((await aiCall(env, "x".repeat(6001))).status, 400);
  assert.equal((await aiCall(env, "x", { product: {} })).status, 400);

  // 全站每日上限：env 设为 2
  const limited = makeEnv({ });
  limited.env.REPLACER_AI_DAILY_GLOBAL = "2";
  installMock();
  assert.equal((await aiCall(limited.env, "品牌logo [LunaSol，小字]", { ip: "10.0.0.1" })).status, 200);
  assert.equal((await aiCall(limited.env, "品牌logo [LunaSol，小字]", { ip: "10.0.0.2" })).status, 200);
  const r3 = await aiCall(limited.env, "品牌logo [LunaSol，小字]", { ip: "10.0.0.3" });
  assert.equal(r3.status, 429);
  assert.match(r3.data.error, /额度已用完/);
});


test("匿名设备维度：同一设备换 IP 不再重置免费次数；同一 IP 换设备仍受限；新设备+新 IP 可用", async () => {
  const { env, db } = makeEnv();
  const mock = installMock();
  const prompt = "品牌logo [LunaSol，小字]";
  const devA = "dev-aaaaaaaa";
  const devB = "dev-bbbbbbbb";
  // 设备 A 在 IP1 用完 10 次
  for (let i = 0; i < 10; i++) {
    const r = await aiCall(env, prompt, { ip: "10.0.0.1", device: devA });
    assert.equal(r.status, 200);
    assert.equal(r.data.channel, "free");
  }
  assert.equal(db.prepare("SELECT free_used FROM replacer_ai_device_usage WHERE day = ? AND device = ?").get(day(), devA).free_used, 10);
  // 设备 A 换到 IP2：设备维度已满 → 402，且不调用模型；IP2 维度不多计
  const callsBefore = mock.deepseekCalls.length;
  let r = await aiCall(env, prompt, { ip: "10.0.0.2", device: devA });
  assert.equal(r.status, 402);
  assert.equal(r.data.code, "AI_FREE_LIMIT_LOGIN");
  assert.equal(mock.deepseekCalls.length, callsBefore);
  const ip2Row = db.prepare("SELECT free_used FROM replacer_ai_usage WHERE day = ? AND user_id = 0 AND ip = '10.0.0.2'").get(day());
  assert.ok(!ip2Row || ip2Row.free_used === 0);
  const quota = await call(env, "GET", "/api/replacer/ai/quota", { ip: "10.0.0.2", device: devA });
  assert.equal(quota.data.freeLeft, 0);
  assert.equal(quota.data.freeUsed, 10);

  // 设备 B 使用同一 IP1：IP 维度已满 → 402
  r = await aiCall(env, prompt, { ip: "10.0.0.1", device: devB });
  assert.equal(r.status, 402);
  assert.equal(r.data.code, "AI_FREE_LIMIT_LOGIN");
  assert.equal(db.prepare("SELECT free_used FROM replacer_ai_device_usage WHERE day = ? AND device = ?").get(day(), devB), undefined);

  // 新设备 + 新 IP：仍可正常用免费额度
  r = await aiCall(env, prompt, { ip: "10.0.0.3", device: devB });
  assert.equal(r.status, 200);
  assert.equal(r.data.channel, "free");
  assert.equal(r.data.quota.freeLeft, 9);
  // 未带设备头的未登录请求（如脚本）：仍按 IP 计数
  r = await aiCall(env, prompt, { ip: "10.0.0.3" });
  assert.equal(r.status, 200);
  assert.equal(r.data.quota.freeLeft, 8);
});

test("匿名设备维度：模型失败回退时设备维度与 IP 维度额度都不被占用", async () => {
  const { env, db } = makeEnv();
  installMock({ deepseek: () => ({ httpError: "Internal Server Error", status: 500 }) });
  const prompt = "品牌logo [LunaSol，思源黑体小字左上角]，规格 500g";
  const dev = "dev-cccccccc";
  for (let i = 0; i < 2; i++) {
    const r = await aiCall(env, prompt, { ip: "10.0.1.1", device: dev });
    assert.equal(r.status, 200);
    assert.equal(r.data.source, "fallback");
    assert.equal(r.data.quota.freeLeft, 10);
  }
  const devRow = db.prepare("SELECT free_used FROM replacer_ai_device_usage WHERE day = ? AND device = ?").get(day(), dev);
  assert.ok(!devRow || devRow.free_used === 0);
  const ipRow = db.prepare("SELECT free_used FROM replacer_ai_usage WHERE day = ? AND user_id = 0 AND ip = '10.0.1.1'").get(day());
  assert.ok(!ipRow || ipRow.free_used === 0);
});

test("登录用户免费额度只按账号统计，不占用设备维度", async () => {
  const { env, db } = makeEnv();
  installMock();
  const u = seedUser(env, { email: "devt@test.local", points: 0 });
  const r = await aiCall(env, "品牌logo [LunaSol，小字]", { token: u.token, ip: "10.9.9.9", device: "dev-dddddddd" });
  assert.equal(r.status, 200);
  assert.equal(r.data.channel, "free");
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM replacer_ai_device_usage").get().n, 0);
});


test("设备头签名校验：伪造/过期签名的设备头被忽略（只按 IP 计数），未登录配额接口下发当天 deviceSig", async () => {
  const { env, db } = makeEnv();
  installMock();
  // 匿名 quota：带设备头时返回 deviceSig，且签名与当天 HMAC 一致
  const q = await call(env, "GET", "/api/replacer/ai/quota", { ip: "10.2.0.1", device: "dev-eeeeeeee" });
  assert.equal(q.status, 200);
  assert.equal(q.data.freeLeft, 10);
  const expectSig = createHmac("sha256", String(env.AUTH_SECRET)).update(day() + ":dev-eeeeeeee").digest("hex");
  assert.equal(q.data.deviceSig, expectSig);

  // 伪造签名（随便填一个）：设备头被忽略，只按 IP 计数；设备维度不写入
  for (let i = 0; i < 10; i++) {
    const r = await aiCall(env, "品牌logo [LunaSol，小字]", { ip: "10.2.0.2", device: "dev-ffffffff", deviceSig: "deadbeef" });
    assert.equal(r.status, 200);
    assert.equal(r.data.channel, "free");
  }
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM replacer_ai_device_usage").get().n, 0);
  // 第 11 次同一 IP 被拦（伪造设备头没有让它获得新的 10 次）
  const r11 = await aiCall(env, "品牌logo [LunaSol，小字]", { ip: "10.2.0.2", device: "dev-ffffffff", deviceSig: "deadbeef" });
  assert.equal(r11.status, 402);
  assert.equal(r11.data.code, "AI_FREE_LIMIT_LOGIN");
  // 正确签名（客户端从 quota 拿到的 deviceSig）+ 新 IP：设备维度计数生效，10 次后换 IP 仍被拦
  const dev = "dev-gggggggg";
  const sig = createHmac("sha256", String(env.AUTH_SECRET)).update(day() + ":" + dev).digest("hex");
  for (let i = 0; i < 10; i++) {
    const r = await aiCall(env, "品牌logo [LunaSol，小字]", { ip: "10.2.1.1", device: dev, deviceSig: sig });
    assert.equal(r.status, 200);
  }
  const blocked = await aiCall(env, "品牌logo [LunaSol，小字]", { ip: "10.2.1.2", device: dev, deviceSig: sig });
  assert.equal(blocked.status, 402);
  assert.equal(blocked.data.code, "AI_FREE_LIMIT_LOGIN");
  // 换到 IP3 但带过期日签名：设备头无效 → 只按 IP3 计数（获得 1 次），不会绕过
  const staleSig = createHmac("sha256", String(env.AUTH_SECRET)).update("2000-01-01:" + dev).digest("hex");
  const stale = await aiCall(env, "品牌logo [LunaSol，小字]", { ip: "10.2.1.3", device: dev, deviceSig: staleSig });
  assert.equal(stale.status, 200);
  assert.equal(stale.data.quota.freeLeft, 9);
  // 登录用户 quota 不下发 deviceSig
  const u = seedUser(env, { email: "sig@test.local" });
  const ql = await call(env, "GET", "/api/replacer/ai/quota", { token: u.token, device: dev });
  assert.equal(ql.data.deviceSig, undefined);
});
