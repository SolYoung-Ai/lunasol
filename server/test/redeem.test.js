// 兑换码测试：真实 SQLite 模拟 D1
// 覆盖：管理员生成、类型与数量校验、积分/永久会员到账、重复与并发防重、作废/恢复、格式容错、后台列表
import { test } from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createHash } from "node:crypto";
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
    },
  };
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

const create = (env, token, body) => call(env, "POST", "/api/admin/redeem-codes", { token, body });
const redeem = (env, token, code) => call(env, "POST", "/api/redeem", { token, body: { code } });

test("兑换码：管理员生成（积分 / 永久会员 / 批量）与参数、权限校验", async () => {
  const { env, db } = makeEnv();
  const admin = seedUser(env, { email: "admin@test.local" });
  const user = seedUser(env, { email: "u@test.local" });

  // 权限
  assert.equal((await create(env, user.token, { kind: "points", points: 100 })).status, 403);
  assert.equal((await call(env, "GET", "/api/admin/redeem-codes")).status, 401);
  assert.equal((await create(env, admin.token, { kind: "bad", points: 100 })).status, 400);
  assert.equal((await create(env, admin.token, { kind: "points", points: 0 })).status, 400);
  assert.equal((await create(env, admin.token, { kind: "points", points: 1.5 })).status, 400);
  assert.equal((await create(env, admin.token, { kind: "points", points: 100, count: 0 })).status, 400);
  assert.equal((await create(env, admin.token, { kind: "points", points: 100, count: 101 })).status, 400);

  // 积分 100 × 2
  let r = await create(env, admin.token, { kind: "points", points: 100, count: 2, note: "测试批次" });
  assert.equal(r.status, 201);
  assert.equal(r.data.created.length, 2);
  for (const c of r.data.created) assert.match(c, /^LS(-[A-Z2-9]{4}){3}$/);
  assert.notEqual(r.data.created[0], r.data.created[1]);
  const row = db.prepare("SELECT * FROM redeem_codes WHERE code = ?").get(r.data.created[0].replace(/-/g, ""));
  assert.equal(row.kind, "points");
  assert.equal(row.points, 100);
  assert.equal(row.status, "active");
  assert.equal(row.note, "测试批次");
  assert.equal(row.created_by, "admin@test.local");

  // 永久会员 × 1
  r = await create(env, admin.token, { kind: "forever", count: 1 });
  assert.equal(r.status, 201);
  const fr = db.prepare("SELECT * FROM redeem_codes WHERE code = ?").get(r.data.created[0].replace(/-/g, ""));
  assert.equal(fr.kind, "forever");
  assert.equal(fr.points, 0);

  // 列表与汇总
  const list = await call(env, "GET", "/api/admin/redeem-codes", { token: admin.token });
  assert.equal(list.status, 200);
  assert.equal(list.data.summary.total, 3);
  assert.equal(list.data.summary.active, 3);
  assert.equal(list.data.codes.length, 3);
  assert.ok(list.data.codes.every((x) => /^LS(-[A-Z2-9]{4}){3}$/.test(x.displayCode)));
});

test("兑换码：积分到账、重复兑换不重复发放、永久会员开通", async () => {
  const { env, db } = makeEnv();
  const admin = seedUser(env, { email: "admin@test.local" });
  const u1 = seedUser(env, { email: "u1@test.local", points: 20 });
  const u2 = seedUser(env, { email: "u2@test.local" });

  const pts = (await create(env, admin.token, { kind: "points", points: 300, count: 1 })).data.created[0];
  // 小写 + 分隔符 + 空格也能兑换
  let r = await redeem(env, u1.token, " " + pts.toLowerCase().replace(/-/g, " ") + " ");
  assert.equal(r.status, 200);
  assert.equal(r.data.kind, "points");
  assert.equal(r.data.points, 300);
  assert.equal(r.data.user.points, 320);
  assert.equal(db.prepare("SELECT points FROM users WHERE id = ?").get(u1.id).points, 320);
  const used = db.prepare("SELECT * FROM redeem_codes WHERE code = ?").get(pts.replace(/-/g, ""));
  assert.equal(used.status, "used");
  assert.equal(used.used_by, u1.id);
  assert.ok(used.used_at > 0);

  // 同用户重复兑换：409，不再发放
  r = await redeem(env, u1.token, pts);
  assert.equal(r.status, 409);
  assert.equal(db.prepare("SELECT points FROM users WHERE id = ?").get(u1.id).points, 320);

  // 其他用户使用同一码：409
  r = await redeem(env, u2.token, pts);
  assert.equal(r.status, 409);
  assert.equal(db.prepare("SELECT points FROM users WHERE id = ?").get(u2.id).points, 0);

  // 永久会员码
  const foreverCode = (await create(env, admin.token, { kind: "forever", count: 1 })).data.created[0];
  r = await redeem(env, u2.token, foreverCode);
  assert.equal(r.status, 200);
  assert.equal(r.data.kind, "forever");
  assert.equal(r.data.user.forever, true);
  assert.equal(db.prepare("SELECT forever FROM users WHERE id = ?").get(u2.id).forever, 1);
  // 已用永久码不可再兑
  r = await redeem(env, u1.token, foreverCode);
  assert.equal(r.status, 409);

  // 已是永久会员再兑另一个永久码：409 且不消耗该码
  const foreverCode2 = (await create(env, admin.token, { kind: "forever", count: 1 })).data.created[0];
  r = await redeem(env, u2.token, foreverCode2);
  assert.equal(r.status, 409);
  assert.match(r.data.error, /已是永久会员/);
  assert.equal(db.prepare("SELECT status FROM redeem_codes WHERE code = ?").get(foreverCode2.replace(/-/g, "")).status, "active");

  // /api/me 反映到账；后台列表带使用人
  const me = await call(env, "GET", "/api/me", { token: u1.token });
  assert.equal(me.data.user.points, 320);
  const list = await call(env, "GET", "/api/admin/redeem-codes", { token: admin.token });
  const usedRow = list.data.codes.find((x) => x.status === "used" && x.kind === "points");
  assert.equal(usedRow.usedBy, u1.id);
  assert.equal(usedRow.usedByEmail, "u1@test.local");
  assert.equal(list.data.summary.used, 2);
});

test("兑换码：作废与恢复、格式容错、无效码提示", async () => {
  const { env, db } = makeEnv();
  const admin = seedUser(env, { email: "admin@test.local" });
  const u = seedUser(env, { email: "u@test.local" });

  // 格式/不存在
  assert.equal((await redeem(env, u.token, "")).status, 400);
  assert.equal((await redeem(env, u.token, "HELLO")).status, 400);
  assert.equal((await redeem(env, u.token, "LS-AAAA-BBBB-CCCC")).status, 400);
  assert.equal((await call(env, "POST", "/api/redeem", { body: { code: "LS-AAAA-BBBB-CCCC" } })).status, 401);

  const code = (await create(env, admin.token, { kind: "points", points: 500, count: 1 })).data.created[0];
  const id = db.prepare("SELECT id FROM redeem_codes WHERE code = ?").get(code.replace(/-/g, "")).id;

  // 作废 → 不能兑换
  let r = await call(env, "PATCH", `/api/admin/redeem-codes/${id}`, { token: admin.token, body: { status: "disabled" } });
  assert.equal(r.status, 200);
  r = await redeem(env, u.token, code);
  assert.equal(r.status, 400);
  assert.match(r.data.error, /作废/);
  // 恢复 → 可兑换；只输入 12 位主体也能兑
  r = await call(env, "PATCH", `/api/admin/redeem-codes/${id}`, { token: admin.token, body: { status: "active" } });
  assert.equal(r.status, 200);
  const bodyOnly = code.replace(/-/g, "").slice(2);
  r = await redeem(env, u.token, bodyOnly);
  assert.equal(r.status, 200);
  assert.equal(db.prepare("SELECT points FROM users WHERE id = ?").get(u.id).points, 500);
  // 已使用不可再作废/恢复
  r = await call(env, "PATCH", `/api/admin/redeem-codes/${id}`, { token: admin.token, body: { status: "disabled" } });
  assert.equal(r.status, 409);
  // 非法状态 / 不存在的 id
  assert.equal((await call(env, "PATCH", `/api/admin/redeem-codes/${id}`, { token: admin.token, body: { status: "x" } })).status, 400);
  assert.equal((await call(env, "PATCH", "/api/admin/redeem-codes/99999", { token: admin.token, body: { status: "disabled" } })).status, 404);
});

test("兑换码：工具函数与并发场景（两次提交同一码只到账一次）", async () => {
  assert.equal(__test.normalizeRedeemCode(" ls-abcd-2345-efgh "), "LSABCD2345EFGH");
  assert.equal(__test.normalizeRedeemCode("abcd2345efgh"), "LSABCD2345EFGH");
  assert.equal(__test.formatRedeemCode("LSABCD2345EFGH"), "LS-ABCD-2345-EFGH");

  const { env, db } = makeEnv();
  const admin = seedUser(env, { email: "admin@test.local" });
  const u = seedUser(env, { email: "u@test.local" });
  const code = (await create(env, admin.token, { kind: "points", points: 100, count: 1 })).data.created[0];
  // 模拟用户双击/并发两次提交
  const [a, b] = await Promise.all([redeem(env, u.token, code), redeem(env, u.token, code)]);
  const okCount = [a, b].filter((x) => x.status === 200).length;
  assert.equal(okCount, 1);
  assert.equal([a, b].filter((x) => x.status === 409).length, 1);
  assert.equal(db.prepare("SELECT points FROM users WHERE id = ?").get(u.id).points, 100);
});

test("兑换码：作废/恢复同时支持 POST（兼容旧预检缓存）", async () => {
  const { env, db } = makeEnv();
  const admin = seedUser(env, { email: "admin@test.local" });
  const u = seedUser(env, { email: "u@test.local" });
  const code = (await create(env, admin.token, { kind: "points", points: 100, count: 1 })).data.created[0];
  const id = db.prepare("SELECT id FROM redeem_codes WHERE code = ?").get(code.replace(/-/g, "")).id;
  let r = await call(env, "POST", `/api/admin/redeem-codes/${id}`, { token: admin.token, body: { status: "disabled" } });
  assert.equal(r.status, 200);
  assert.equal(db.prepare("SELECT status FROM redeem_codes WHERE id = ?").get(id).status, "disabled");
  r = await redeem(env, u.token, code);
  assert.equal(r.status, 400);
  r = await call(env, "POST", `/api/admin/redeem-codes/${id}`, { token: admin.token, body: { status: "active" } });
  assert.equal(r.status, 200);
  r = await redeem(env, u.token, code);
  assert.equal(r.status, 200);
});
