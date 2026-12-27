import { test } from "node:test";
import assert from "node:assert/strict";
import { handleReplacerAi } from "../src/app.js";

const req = (body, headers = {}) =>
  new Request("https://lunasol-api.test/api/replacer/ai", {
    method: "POST",
    headers: { "Content-Type": "application/json", ...headers },
    body: JSON.stringify(body),
  });

const okProduct = { name: "红润底气茶", fields: { 产品名: "红润底气茶", 品牌: "山野记", 规格: "20袋×10克" } };

function kv(initial = {}) {
  const store = new Map(Object.entries(initial));
  return {
    store,
    async get(k) {
      return store.has(k) ? store.get(k) : null;
    },
    async put(k, v) {
      store.set(k, v);
    },
  };
}

test("AI 智能替换：调用模型、解析 JSON 并返回替换结果", async () => {
  const calls = [];
  const env = {
    MEDIA: kv(),
    AI: {
      async run(model, opts) {
        calls.push({ model, opts });
        return {
          response:
            '```json\n{"prompt":"品牌logo [山野记，思源黑体小字左上角]","changes":[{"field":"品牌","from":"LunaSol","to":"山野记"}]}\n```',
        };
      },
    },
  };
  const out = await handleReplacerAi(
    req({ prompt: "品牌logo [LunaSol，思源黑体小字左上角]", product: okProduct }, { "CF-Connecting-IP": "1.2.3.4" }),
    env,
  );
  assert.equal(out.prompt, "品牌logo [山野记，思源黑体小字左上角]");
  assert.deepEqual(out.changes, [{ field: "品牌", from: "LunaSol", to: "山野记" }]);
  assert.ok(out.model);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].opts.messages.length, 2);
  assert.match(calls[0].opts.messages[1].content, /红润底气茶/);
  // 成功调用计 2 个成功额度（IP/全局）+ 2 个尝试额度
  assert.equal(env.MEDIA.store.size, 4);
});

test("AI 智能替换：参数校验与未配置提示", async () => {
  await assert.rejects(handleReplacerAi(req({ prompt: "x", product: okProduct }), {}), (e) => e.status === 503);
  const env = { AI: { run: async () => ({ response: "" }) } };
  await assert.rejects(handleReplacerAi(req({ prompt: "  ", product: okProduct }), env), (e) => e.status === 400);
  await assert.rejects(
    handleReplacerAi(req({ prompt: "x".repeat(6001), product: okProduct }), env),
    (e) => e.status === 400,
  );
  await assert.rejects(handleReplacerAi(req({ prompt: "x", product: {} }), env), (e) => e.status === 400);
});

test("AI 智能替换：每日次数用完后返回 429", async () => {
  const day = new Date(Date.now() + 8 * 3600 * 1000).toISOString().slice(0, 10);
  const env = {
    MEDIA: kv({ [`rplai:${day}:1.2.3.4`]: "30" }),
    AI: { run: async () => ({ response: "{}" }) },
  };
  await assert.rejects(
    handleReplacerAi(req({ prompt: "产品名 []", product: okProduct }, { "CF-Connecting-IP": "1.2.3.4" }), env),
    (e) => e.status === 429,
  );
});

test("AI 智能替换：所有模型失败或返回异常时返回 502", async () => {
  const env = {
    MEDIA: kv(),
    AI: {
      async run() {
        throw new Error("account not enabled");
      },
    },
  };
  await assert.rejects(handleReplacerAi(req({ prompt: "产品名 []", product: okProduct }), env), (e) => e.status === 502);

  const badJson = { MEDIA: kv(), AI: { run: async () => ({ response: "not json" }) } };
  await assert.rejects(
    handleReplacerAi(req({ prompt: "产品名 []", product: okProduct }), badJson),
    (e) => e.status === 502,
  );
});
