// 替换器历史记录：AI 替换成功后自动保存；登录后按账号查询 / 详情 / 删除；只能看到自己的
import { test } from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createHash } from "node:crypto";
import { handleRequest } from "../src/app.js";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const MIG_DIR = path.join(HERE, "..", "migrations");
const sha256 = (t) => createHash("sha256").update(t).digest("hex");

function makeD1() {
  const db = new DatabaseSync(":memory:");
  for (const f of readdirSync(MIG_DIR).filter((x) => x.endsWith(".sql")).sort()) db.exec(readFileSync(path.join(MIG_DIR, f), "utf8"));
  const norm = (row) => (row ? { ...row } : row);
  const stmt = (sql, params = []) => ({
    bind(...args) { return stmt(sql, args); },
    async first() { const row = db.prepare(sql).get(...params); return row === undefined ? null : norm(row); },
    async all() { return { results: db.prepare(sql).all(...params).map(norm), success: true }; },
    async run() { const info = db.prepare(sql).run(...params); return { success: true, meta: { changes: Number(info.changes || 0) } }; },
    _runSync() { const info = db.prepare(sql).run(...params); return { success: true, meta: { changes: Number(info.changes || 0) } }; },
  });
  return { db, DB: { prepare(sql) { return stmt(sql); }, async batch(stmts) { db.exec("BEGIN"); try { const out = stmts.map((s) => s._runSync()); db.exec("COMMIT"); return out; } catch (e) { db.exec("ROLLBACK"); throw e; } } } };
}
function makeEnv() {
  const { DB, db } = makeD1();
  const env = { __db: db, DB, SITE_URL: "https://lunasol.work", SITE_ORIGINS: "https://lunasol.work", AUTH_SECRET: "test-secret", DEEPSEEK_API_KEY: "sk-test" };
  return { env, db };
}
function seedUser(env, { email, points = 100 }) {
  const info = env.__db.prepare("INSERT INTO users (email, points, forever, password_hash, created_at, updated_at) VALUES (?, ?, 0, 'x', ?, ?)").run(email, points, Date.now(), Date.now());
  const id = Number(info.lastInsertRowid);
  const token = "tok_" + id + "_" + "x".repeat(24);
  env.__db.prepare("INSERT INTO sessions (token_hash, user_id, expires_at, created_at) VALUES (?, ?, ?, ?)").run(sha256(token), id, Date.now() + 86400000, Date.now());
  return { id, token, email };
}
async function call(env, method, p, { token, body } = {}) {
  const headers = {};
  if (token) headers.Authorization = "Bearer " + token;
  if (body !== undefined) headers["Content-Type"] = "application/json";
  const req = new Request("https://api.test" + p, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
  const res = await handleRequest(req, env);
  const text = await res.text();
  let data = null;
  try { data = JSON.parse(text); } catch { data = null; }
  return { status: res.status, data };
}
const origFetch = globalThis.fetch;
function installMock() {
  globalThis.fetch = async () => new Response(JSON.stringify({ choices: [{ message: { content: JSON.stringify({ prompt: "换成你的产品 红润底气茶 的主图", changes: [{ field: "品牌", from: "旧品牌", to: "红润底气茶" }] }) } }] }), { status: 200, headers: { "Content-Type": "application/json" } });
}
function restoreMock() { globalThis.fetch = origFetch; }

test("历史记录：AI 替换成功后自动保存；未登录 401；查询/详情/删除/越权隔离", async () => {
  const { env } = makeEnv();
  const a = seedUser(env, { email: "a@test.local" });
  const b = seedUser(env, { email: "b@test.local" });
  let r = await call(env, "GET", "/api/replacer/history");
  assert.equal(r.status, 401);
  r = await call(env, "POST", "/api/replacer/history", { body: { inputPrompt: "x", outputPrompt: "y" } });
  assert.equal(r.status, 401);

  installMock();
  try {
    r = await call(env, "POST", "/api/replacer/ai", { token: a.token, body: { prompt: "生成一套主图：品牌旧品牌", product: { name: "红润底气茶", fields: { 品牌: "红润底气茶" } } } });
    assert.equal(r.status, 200);
    assert.match(r.data.historyId, /^h_/);
    r = await call(env, "POST", "/api/replacer/ai", { token: a.token, body: { prompt: "第二条提示词", product: { name: "红润底气茶", fields: { 品牌: "红润底气茶" } } } });
    assert.equal(r.status, 200);
  } finally { restoreMock(); }

  r = await call(env, "GET", "/api/replacer/history", { token: a.token });
  assert.equal(r.status, 200);
  assert.equal(r.data.items.length, 2);
  assert.equal(r.data.items[0].inputPrompt, "第二条提示词");
  assert.equal(r.data.items[0].productName, "红润底气茶");
  assert.equal(r.data.items[0].outputPrompt, "");
  const firstId = r.data.items[1].id;
  r = await call(env, "GET", "/api/replacer/history?id=" + firstId, { token: a.token });
  assert.equal(r.status, 200);
  assert.equal(r.data.item.outputPrompt, "换成你的产品 红润底气茶 的主图");
  assert.equal(r.data.item.changes[0].to, "红润底气茶");

  // 别人看不到、删不了
  r = await call(env, "GET", "/api/replacer/history", { token: b.token });
  assert.equal(r.data.items.length, 0);
  r = await call(env, "GET", "/api/replacer/history?id=" + firstId, { token: b.token });
  assert.equal(r.status, 404);
  r = await call(env, "DELETE", "/api/replacer/history/" + firstId, { token: b.token });
  assert.equal(r.status, 404);

  r = await call(env, "DELETE", "/api/replacer/history/" + firstId, { token: a.token });
  assert.equal(r.status, 200);
  r = await call(env, "GET", "/api/replacer/history", { token: a.token });
  assert.equal(r.data.items.length, 1);
  r = await call(env, "DELETE", "/api/replacer/history/" + firstId, { token: a.token });
  assert.equal(r.status, 404);
});

test("模型失败不保存历史记录", async () => {
  const { env } = makeEnv();
  const a = seedUser(env, { email: "f@test.local" });
  globalThis.fetch = async () => new Response("boom", { status: 500 });
  try {
    const r = await call(env, "POST", "/api/replacer/ai", { token: a.token, body: { prompt: "生成主图", product: { name: "茶", fields: { 品牌: "茶" } } } });
    assert.equal(r.status, 502);
  } finally { restoreMock(); }
  const list = await call(env, "GET", "/api/replacer/history", { token: a.token });
  assert.equal(list.data.items.length, 0);
});
