// 替换器 AI 测试：真实 SQLite 模拟 D1 + mock DeepSeek / 一人付 / Workers AI 视觉模型
// 规则：必须登录；AI 精准替换每天免费 3 次，超出 5 积分/次（管理员与永久会员同样计费）；产品信息 AI 识别免费使用、不计次不扣分
// 功能：AI 精准替换（/api/replacer/ai）计次扣费；产品信息 AI 识别（/api/replacer/product-ai）免费且不影响替换额度
import { test, afterEach } from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createHash } from "node:crypto";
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

function makeEnv({ opcpay = false, withAi = false } = {}) {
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
  if (withAi) {
    env.AI = {
      async run(model, input) {
        aiMock.visionCalls.push({ model, input });
        const out = await aiMock.vision(model, input, aiMock.visionCalls.length);
        return typeof out === "string" ? { response: out } : out;
      },
    };
  }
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
const PNG_DATA_URL =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=";

async function call(env, method, pathname, { token, body, ip = "1.2.3.4" } = {}) {
  const headers = { "CF-Connecting-IP": ip };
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
const aiCall = (env, prompt, opts = {}) => call(env, "POST", "/api/replacer/ai", { ...opts, body: { prompt, product: opts.product || okProduct } });
const recognizeCall = (env, images, opts = {}) => call(env, "POST", "/api/replacer/product-ai", { ...opts, body: { images } });

/* ---------------- mock DeepSeek / Workers AI / 一人付 ---------------- */
let savedFetch = null;
const aiMock = { visionCalls: [], vision: null };
afterEach(() => {
  if (savedFetch) globalThis.fetch = savedFetch;
  savedFetch = null;
  aiMock.visionCalls = [];
  aiMock.vision = null;
});
function installMock({ deepseek, opcpayAccess, opcpayConsume, vision } = {}) {
  const state = {
    deepseekCalls: [],
    consumeCalls: [],
    accessCalls: [],
    deepseek: deepseek || (() => JSON.stringify({ edits: [{ old: "LunaSol", new: "山野记", field: "品牌" }] })),
    opcpayAccess: opcpayAccess || (() => ({ access_granted: true, requires_consumption: true, decision: "ALLOW", remaining: 20, total: 20, used: 0, quota_unit: "POINT" })),
    opcpayConsume: opcpayConsume || ((body) => ({ status: "SUCCEEDED", confirmed: true, idempotency_key: body.idempotency_key, consumed: body.amount, quota_unit: "POINT", remaining: 4, consume_order_id: "co-1" })),
  };
  aiMock.vision = vision || (() => JSON.stringify({ product_name: "红润底气茶", brand: "山野记" }));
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

test("必须登录：未登录调用 AI 替换/产品识别/额度接口均 401", async () => {
  const { env } = makeEnv({ withAi: true });
  const mock = installMock();
  let r = await aiCall(env, "品牌logo [LunaSol，小字]");
  assert.equal(r.status, 401);
  assert.equal(r.data.code, "LOGIN_REQUIRED");
  r = await recognizeCall(env, [{ side: "正面", src: PNG_DATA_URL }]);
  assert.equal(r.status, 401);
  assert.equal(r.data.code, "LOGIN_REQUIRED");
  r = await call(env, "GET", "/api/replacer/ai/quota");
  assert.equal(r.status, 401);
  assert.equal(mock.deepseekCalls.length, 0);
  assert.equal(aiMock.visionCalls.length, 0);
});

test("DeepSeek：解析 JSON、多处旧品牌全局替换、登录用户每日 3 次免费与配额递减", async () => {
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
  const u = seedUser(env, { email: "free@test.local", points: 0 });
  const prompt = "品牌logo [LunaSol，思源黑体小字左上角]，底部写 LunaSol，角落小字 LunaSol，规格 500g";
  const r = await aiCall(env, prompt, { token: u.token });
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
  assert.equal(r.data.quota.freeLimit, 3);
  assert.equal(r.data.quota.freeUsed, 1);
  assert.equal(r.data.quota.freeLeft, 2);
  assert.equal(r.data.quota.pricePoints, 5);
  // 请求 DeepSeek 的方式与鉴权
  assert.equal(mock.deepseekCalls.length, 1);
  assert.equal(mock.deepseekCalls[0].auth, "Bearer sk-test-deepseek");
  assert.equal(mock.deepseekCalls[0].body.model, "deepseek-chat");
  assert.equal(mock.deepseekCalls[0].body.response_format.type, "json_object");
  assert.match(mock.deepseekCalls[0].body.messages[1].content, /红润底气茶/);
  // D1 计次：按账号（user_id），ip 为空串
  const row = db.prepare("SELECT * FROM replacer_ai_usage WHERE day = ? AND user_id = ? AND ip = ''").get(day(), u.id);
  assert.equal(row.free_used, 1);
  // 第二次、第三次仍免费
  assert.equal((await aiCall(env, prompt, { token: u.token })).data.quota.freeLeft, 1);
  const r3 = await aiCall(env, prompt, { token: u.token });
  assert.equal(r3.status, 200);
  assert.equal(r3.data.quota.freeLeft, 0);
  assert.equal(r3.data.charged, 0);
});

test("登录用户：免费 3 次后每次扣 5 积分（站内积分优先）；积分不足 402 且不调模型；永久会员、管理员不限次", async () => {
  const { env, db } = makeEnv();
  const mock = installMock();
  const u = seedUser(env, { email: "u@test.local", points: 12 });
  setUsage(db, day(), u.id, "", 3, 0);
  let r = await aiCall(env, "品牌logo [LunaSol，小字]", { token: u.token });
  assert.equal(r.status, 200);
  assert.equal(r.data.source, "ai");
  assert.equal(r.data.charged, 5);
  assert.equal(r.data.channel, "points");
  assert.equal(r.data.quota.freeLeft, 0);
  assert.equal(r.data.quota.localPoints, 7);
  assert.equal(db.prepare("SELECT points FROM users WHERE id = ?").get(u.id).points, 7);
  assert.equal(db.prepare("SELECT paid_used FROM replacer_ai_usage WHERE day = ? AND user_id = ? AND ip = ''").get(day(), u.id).paid_used, 1);
  r = await aiCall(env, "品牌logo [LunaSol，小字]", { token: u.token });
  assert.equal(r.status, 200);
  assert.equal(r.data.charged, 5);
  assert.equal(db.prepare("SELECT points FROM users WHERE id = ?").get(u.id).points, 2);
  // 剩 2 积分不足 5 → 402，且不调用模型
  const callsBefore = mock.deepseekCalls.length;
  r = await aiCall(env, "品牌logo [LunaSol，小字]", { token: u.token });
  assert.equal(r.status, 402);
  assert.equal(r.data.code, "AI_NEED_POINTS");
  assert.equal(r.data.need, 5);
  assert.equal(r.data.have, 2);
  assert.equal(mock.deepseekCalls.length, callsBefore);
  assert.match(r.data.error, /3 次免费已用完/);

  // 永久会员与管理员也照常计费：免费 3 次用完后仍需扣 5 积分；积分不足时 402
  for (const who of [
    { email: "vip@test.local", forever: 1, tag: "永久会员" },
    { email: "admin@test.local", forever: 0, tag: "管理员" },
  ]) {
    const sp = seedUser(env, { email: who.email, points: 5, forever: who.forever });
    setUsage(db, day(), sp.id, "", 3, 1);
    r = await aiCall(env, "品牌logo [LunaSol，小字]", { token: sp.token });
    assert.equal(r.status, 200, who.tag);
    assert.equal(r.data.charged, 5, who.tag);
    assert.equal(r.data.channel, "points", who.tag);
    assert.equal(r.data.quota.unlimited, false, who.tag);
    assert.equal(db.prepare("SELECT points FROM users WHERE id = ?").get(sp.id).points, 0, who.tag);
    assert.equal(db.prepare("SELECT paid_used FROM replacer_ai_usage WHERE day = ? AND user_id = ? AND ip = ''").get(day(), sp.id).paid_used, 2, who.tag);
    r = await aiCall(env, "品牌logo [LunaSol，小字]", { token: sp.token });
    assert.equal(r.status, 402, who.tag);
    assert.equal(r.data.code, "AI_NEED_POINTS", who.tag);
  }
});

test("站内积分为 0 时通过一人付核销 5 积分；幂等键按天+序号固定", async () => {
  const { env, db } = makeEnv({ opcpay: true });
  const mock = installMock();
  const u = seedUser(env, { email: "opc@test.local", points: 0 });
  setUsage(db, day(), u.id, "", 3, 0);
  let r = await aiCall(env, "品牌logo [LunaSol，小字]", { token: u.token });
  assert.equal(r.status, 200);
  assert.equal(r.data.charged, 5);
  assert.equal(r.data.channel, "opcpay");
  assert.equal(mock.consumeCalls.length, 1);
  const c1 = mock.consumeCalls[0];
  assert.equal(c1.amount, 5);
  assert.equal(c1.user_id, "lsu" + u.id);
  assert.equal(c1.idempotency_key, "rpl-rep-" + u.id + "-" + day().replace(/-/g, "") + "-1");
  assert.equal(db.prepare("SELECT points FROM users WHERE id = ?").get(u.id).points, 0);
  assert.equal(db.prepare("SELECT paid_used FROM replacer_ai_usage WHERE day = ? AND user_id = ? AND ip = ''").get(day(), u.id).paid_used, 1);
  // 再调一次：序号递增
  r = await aiCall(env, "品牌logo [LunaSol，小字]", { token: u.token });
  assert.equal(r.status, 200);
  assert.equal(mock.consumeCalls[1].idempotency_key, "rpl-rep-" + u.id + "-" + day().replace(/-/g, "") + "-2");
});

test("积分不足：返回 402 AI_NEED_POINTS 且不调用模型；一人付核销失败同为积分不足", async () => {
  const { env, db } = makeEnv({ opcpay: true });
  const mock = installMock({
    opcpayAccess: () => ({ access_granted: false, decision: "PURCHASE_REQUIRED", remaining: 0 }),
  });
  const u = seedUser(env, { email: "poor@test.local", points: 0 });
  setUsage(db, day(), u.id, "", 3, 0);
  const r = await aiCall(env, "品牌logo [LunaSol，小字]", { token: u.token });
  assert.equal(r.status, 402);
  assert.equal(r.data.code, "AI_NEED_POINTS");
  assert.equal(r.data.need, 5);
  assert.equal(r.data.have, 0);
  assert.equal(mock.deepseekCalls.length, 0);

  // 一人付余额够但 /consume 明确失败（余额不足）→ 402，不返回 AI 结果
  const mock2 = installMock({
    opcpayAccess: () => ({ access_granted: true, requires_consumption: true, decision: "ALLOW", remaining: 10 }),
    opcpayConsume: () => ({ status: "FAILED", confirmed: false, message: "余额不足", reason_code: "QUOTA_INSUFFICIENT" }),
  });
  const r2 = await aiCall(env, "品牌logo [LunaSol，小字]", { token: u.token });
  assert.equal(r2.status, 402);
  assert.equal(r2.data.code, "AI_NEED_POINTS");
  assert.equal(mock2.consumeCalls.length, 1);
  assert.equal(db.prepare("SELECT paid_used FROM replacer_ai_usage WHERE day = ? AND user_id = ? AND ip = ''").get(day(), u.id).paid_used, 0);
});

test("模型失败/无有效改动：返回 502 且不占免费次数也不扣积分，恢复后仍是第一次免费名额", async () => {
  const { env, db } = makeEnv();
  const u = seedUser(env, { email: "fail@test.local", points: 10 });
  const mock = installMock({ deepseek: () => ({ httpError: "Internal Server Error", status: 500 }) });
  const prompt = "品牌logo [LunaSol，思源黑体小字左上角]，规格 500g";
  let r = await aiCall(env, prompt, { token: u.token });
  assert.equal(r.status, 502);
  assert.match(r.data.error, /AI 精准替换暂时不可用/);
  assert.equal(r.data.prompt, undefined);
  const usageRow = db.prepare("SELECT free_used FROM replacer_ai_usage WHERE day = ? AND user_id = ? AND ip = ''").get(day(), u.id);
  assert.ok(!usageRow || usageRow.free_used === 0);
  assert.ok(mock.deepseekCalls.length >= 1);
  let q = await call(env, "GET", "/api/replacer/ai/quota", { token: u.token });
  assert.equal(q.data.freeLeft, 3);

  // DeepSeek 返回非 JSON 同样 502，不占次数
  installMock({ deepseek: () => "not json at all" });
  r = await aiCall(env, prompt, { token: u.token });
  assert.equal(r.status, 502);
  q = await call(env, "GET", "/api/replacer/ai/quota", { token: u.token });
  assert.equal(q.data.freeLeft, 3);

  // 恢复后：仍是第一次免费名额
  installMock();
  r = await aiCall(env, "品牌logo [LunaSol，小字]", { token: u.token });
  assert.equal(r.status, 200);
  assert.equal(r.data.source, "ai");
  assert.equal(r.data.quota.freeLeft, 2);
  assert.equal(r.data.charged, 0);
  assert.equal(db.prepare("SELECT points FROM users WHERE id = ?").get(u.id).points, 10);
});

test("配额接口：必须登录；返回替换与识别两组独立额度；永久会员/管理员同样按免费 3 次计", async () => {
  const { env, db } = makeEnv();
  installMock();
  const u = seedUser(env, { email: "q@test.local", points: 7 });
  let r = await call(env, "GET", "/api/replacer/ai/quota", { token: u.token });
  assert.equal(r.status, 200);
  assert.deepEqual(
    { freeLimit: r.data.freeLimit, freeLeft: r.data.freeLeft, pricePoints: r.data.pricePoints, loggedIn: r.data.loggedIn, unlimited: r.data.unlimited, available: r.data.available },
    { freeLimit: 3, freeLeft: 3, pricePoints: 5, loggedIn: true, unlimited: false, available: true },
  );
  assert.equal(r.data.features.replace.freeLeft, 3);
  assert.equal(r.data.features.recognize.freeLeft, 3);
  assert.equal(r.data.features.recognize.billed, false);
  assert.equal(r.data.billed, true);
  // 用一次替换 → 只有替换额度减少
  await aiCall(env, "品牌logo [LunaSol，小字]", { token: u.token });
  r = await call(env, "GET", "/api/replacer/ai/quota", { token: u.token });
  assert.equal(r.data.freeLeft, 2);
  assert.equal(r.data.features.replace.freeLeft, 2);
  assert.equal(r.data.features.recognize.freeLeft, 3);
  // 永久会员与管理员也不再显示 unlimited，照常按 3 次免费 + 5 积分计
  const fv = seedUser(env, { email: "qvip@test.local", forever: 1 });
  r = await call(env, "GET", "/api/replacer/ai/quota", { token: fv.token });
  assert.equal(r.data.unlimited, false);
  assert.equal(r.data.freeLeft, 3);
  assert.equal(r.data.loggedIn, true);
  assert.equal(r.data.features.recognize.unlimited, false);
  // 未配置模型
  const bare = makeEnv().env;
  bare.DEEPSEEK_API_KEY = "";
  const bu = seedUser(bare, { email: "bare@test.local" });
  r = await call(bare, "GET", "/api/replacer/ai/quota", { token: bu.token });
  assert.equal(r.data.available, false);
  assert.equal(r.data.features.recognize.available, false);
});

test("参数校验、未配置模型 503 与全站每日上限 429", async () => {
  const noModel = makeEnv().env;
  noModel.DEEPSEEK_API_KEY = "";
  const nu = seedUser(noModel, { email: "nomodel@test.local" });
  const r0 = await aiCall(noModel, "品牌logo [LunaSol，小字]", { token: nu.token });
  assert.equal(r0.status, 503);

  const { env } = makeEnv();
  installMock();
  const u = seedUser(env, { email: "v@test.local" });
  assert.equal((await aiCall(env, "   ", { token: u.token })).status, 400);
  assert.equal((await aiCall(env, "x".repeat(6001), { token: u.token })).status, 400);
  assert.equal((await aiCall(env, "x", { token: u.token, product: {} })).status, 400);

  // 全站每日上限：env 设为 2（多个账号合计）
  const limited = makeEnv({});
  limited.env.REPLACER_AI_DAILY_GLOBAL = "2";
  installMock();
  const u1 = seedUser(limited.env, { email: "l1@test.local" });
  const u2 = seedUser(limited.env, { email: "l2@test.local" });
  const u3 = seedUser(limited.env, { email: "l3@test.local" });
  assert.equal((await aiCall(limited.env, "品牌logo [LunaSol，小字]", { token: u1.token })).status, 200);
  assert.equal((await aiCall(limited.env, "品牌logo [LunaSol，小字]", { token: u2.token })).status, 200);
  const r3 = await aiCall(limited.env, "品牌logo [LunaSol，小字]", { token: u3.token });
  assert.equal(r3.status, 429);
  assert.match(r3.data.error, /额度已用完/);
});

/* ---------------- 产品信息 AI 识别 ---------------- */

test("产品识别：未登录 401；登录后免费识别（不计次、不扣积分），不影响替换额度", async () => {
  const { env, db } = makeEnv({ withAi: true });
  installMock({
    vision: () =>
      JSON.stringify({
        product_name: "长白山人参礼盒",
        brand: "山野记",
        spec: "15g×10袋",
        ingredients: "5 年人参、枸杞",
        origin: "吉林长白山",
        barcode: "",
      }),
  });
  const u = seedUser(env, { email: "rec@test.local", points: 5 });
  const imgs = [{ side: "正面", src: PNG_DATA_URL }, { side: "背面", src: PNG_DATA_URL }];
  let r = await recognizeCall(env, imgs, { token: u.token });
  assert.equal(r.status, 200);
  assert.equal(r.data.name, "长白山人参礼盒");
  assert.equal(r.data.fields["品牌"], "山野记");
  assert.equal(r.data.fields["规格"], "15g×10袋");
  assert.equal(r.data.fields["成分功效"], "5 年人参、枸杞");
  assert.equal(r.data.fields["产地溯源"], "吉林长白山");
  assert.equal(r.data.fields["条形码"], undefined);
  assert.equal(r.data.charged, 0);
  assert.equal(r.data.channel, "free_feature");
  assert.equal(r.data.quota.kind, "recognize");
  assert.equal(r.data.quota.billed, false);
  assert.equal(r.data.quota.freeLeft, 3);
  // 模型收到的消息含 2 张图片
  assert.equal(aiMock.visionCalls.length, 1);
  const userMsg = aiMock.visionCalls[0].input.messages[1].content;
  assert.equal(userMsg.filter((p) => p.type === "image_url").length, 2);
  assert.match(userMsg[0].text, /正面、背面/);

  // 连续识别 6 次全部免费，不写用量、不扣积分
  for (let i = 0; i < 5; i++) {
    r = await recognizeCall(env, imgs, { token: u.token });
    assert.equal(r.status, 200);
    assert.equal(r.data.charged, 0);
  }
  assert.equal(db.prepare("SELECT points FROM users WHERE id = ?").get(u.id).points, 5);
  const recRow = db.prepare("SELECT free_used, paid_used FROM replacer_ai_usage WHERE day = ? AND user_id = ? AND ip = 'recognize'").get(day(), u.id);
  assert.ok(!recRow);
  const q = await call(env, "GET", "/api/replacer/ai/quota", { token: u.token });
  assert.equal(q.data.features.replace.freeLeft, 3);
  assert.equal(q.data.features.recognize.freeLeft, 3);
  // 识别不占用替换的免费次数：替换仍可用 3 次免费
  assert.equal((await aiCall(env, "品牌logo [LunaSol，小字]", { token: u.token })).data.channel, "free");
  assert.equal((await aiCall(env, "品牌logo [LunaSol，小字]", { token: u.token })).data.channel, "free");
  assert.equal((await aiCall(env, "品牌logo [LunaSol，小字]", { token: u.token })).data.channel, "free");
  // 积分为 0 的用户也能正常识别
  const u2 = seedUser(env, { email: "rec2@test.local", points: 0 });
  r = await recognizeCall(env, imgs, { token: u2.token });
  assert.equal(r.status, 200);
  assert.equal(r.data.charged, 0);
  // 模型失败返回 502
  aiMock.vision = () => {
    throw new Error("model down");
  };
  const f = await recognizeCall(env, imgs, { token: u2.token });
  assert.equal(f.status, 502);
  // 参数校验：无图 400、格式不对 400、超过 3 张只取前 3 张
  assert.equal((await recognizeCall(env, [], { token: u2.token })).status, 400);
  assert.equal((await recognizeCall(env, [{ side: "正面", src: "data:text/plain;base64,AAAA" }], { token: u2.token })).status, 400);
  installMock();
  aiMock.visionCalls = [];
  const four = [1, 2, 3, 4].map((i) => ({ side: `图${i}`, src: PNG_DATA_URL }));
  r = await recognizeCall(env, four, { token: u2.token });
  assert.equal(r.status, 200);
  assert.equal(aiMock.visionCalls[0].input.messages[1].content.filter((p) => p.type === "image_url").length, 3);
});

test("产品识别：无视觉模型 503；全站每日上限仍生效", async () => {
  const bare = makeEnv().env; // 无 AI 绑定
  const bu = seedUser(bare, { email: "noai@test.local" });
  const r0 = await recognizeCall(bare, [{ side: "正面", src: PNG_DATA_URL }], { token: bu.token });
  assert.equal(r0.status, 503);

  const { env, db } = makeEnv({ withAi: true });
  env.REPLACER_AI_DAILY_GLOBAL = "1";
  installMock();
  const fv = seedUser(env, { email: "viprec@test.local", points: 0, forever: 1 });
  assert.equal((await recognizeCall(env, [{ side: "正面", src: PNG_DATA_URL }], { token: fv.token })).status, 200);
  setUsage(db, day(), fv.id, "", 0, 1);
  const r = await recognizeCall(env, [{ side: "正面", src: PNG_DATA_URL }], { token: fv.token });
  assert.equal(r.status, 429);
});

test("参数校验、未配置模型 503 与全站每日上限 429", async () => {
  const noModel = makeEnv().env;
  noModel.DEEPSEEK_API_KEY = "";
  const nu = seedUser(noModel, { email: "nomodel@test.local" });
  const r0 = await aiCall(noModel, "品牌logo [LunaSol，小字]", { token: nu.token });
  assert.equal(r0.status, 503);

  const { env } = makeEnv();
  installMock();
  const u = seedUser(env, { email: "v@test.local" });
  assert.equal((await aiCall(env, "   ", { token: u.token })).status, 400);
  assert.equal((await aiCall(env, "x".repeat(6001), { token: u.token })).status, 400);
  assert.equal((await aiCall(env, "x", { token: u.token, product: {} })).status, 400);

  // 全站每日上限：env 设为 2（多个账号合计）
  const limited = makeEnv({});
  limited.env.REPLACER_AI_DAILY_GLOBAL = "2";
  installMock();
  const u1 = seedUser(limited.env, { email: "l1@test.local" });
  const u2 = seedUser(limited.env, { email: "l2@test.local" });
  const u3 = seedUser(limited.env, { email: "l3@test.local" });
  assert.equal((await aiCall(limited.env, "品牌logo [LunaSol，小字]", { token: u1.token })).status, 200);
  assert.equal((await aiCall(limited.env, "品牌logo [LunaSol，小字]", { token: u2.token })).status, 200);
  const r3 = await aiCall(limited.env, "品牌logo [LunaSol，小字]", { token: u3.token });
  assert.equal(r3.status, 429);
  assert.match(r3.data.error, /额度已用完/);
});

/* ---------------- 产品信息 AI 识别 ---------------- */

