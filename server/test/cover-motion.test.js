import { test } from "node:test";
import assert from "node:assert/strict";
import { __test } from "../src/app.js";

const env = {
  DB: {
    prepare: () => ({
      bind: () => ({
        first: async () => ({ id: "detail", icon: "📄", color: "#06b6d4" }),
      }),
    }),
  },
};

const base = () => ({
  title: "测试详情页",
  cat: "detail",
  points: 20,
  ratio: "9:16",
  cover: "/api/media/covers/2026/12/a.jpg",
  items: [{ title: "封面", image: "/api/media/covers/2026/12/a.jpg", promptZh: "中文提示词" }],
});

test("封面长图轮播：coverMotion=long 时强制比例 9:16", async () => {
  const out = await __test.validateTemplateBody(env, { ...base(), ratio: "3:4", coverMotion: "long" });
  assert.equal(out.coverMotion, "long");
  assert.equal(out.ratio, "9:16");
});

test("封面长图轮播：未传 coverMotion 时为静态封面，保留原比例", async () => {
  const out = await __test.validateTemplateBody(env, base());
  assert.equal(out.coverMotion, "");
  assert.equal(out.ratio, "9:16");
  const out2 = await __test.validateTemplateBody(env, { ...base(), coverMotion: "" });
  assert.equal(out2.coverMotion, "");
});

test("封面长图轮播：非法的 coverMotion 被拒绝", async () => {
  await assert.rejects(
    __test.validateTemplateBody(env, { ...base(), coverMotion: "spin" }),
    (e) => e.status === 400,
  );
});

/* ---------------- 效果示例 effect 校验 ---------------- */
test("效果示例：合法数组序列化为 JSON；未传时返回 null（保留原值）；空数组清空", async () => {
  const eff = [
    { before: "/assets/effect/a.webp", after: "/assets/effect/b.webp", label: "示例一" },
    { before: "/api/media/covers/2026/12/a.jpg", after: "/api/media/covers/2026/12/b.jpg" },
  ];
  let out = await __test.validateTemplateBody(env, { ...base(), effect: eff });
  assert.equal(typeof out.effect, "string");
  assert.deepEqual(JSON.parse(out.effect).map((x) => [x.before, x.after]), [
    ["/assets/effect/a.webp", "/assets/effect/b.webp"],
    ["/api/media/covers/2026/12/a.jpg", "/api/media/covers/2026/12/b.jpg"],
  ]);
  assert.equal(JSON.parse(out.effect)[0].label, "示例一");
  out = await __test.validateTemplateBody(env, base());
  assert.equal(out.effect, null);
  out = await __test.validateTemplateBody(env, { ...base(), effect: [] });
  assert.equal(out.effect, "[]");
});

test("效果示例：非法格式/超过 4 组/缺原图或出图均 400", async () => {
  await assert.rejects(() => __test.validateTemplateBody(env, { ...base(), effect: [{ before: "/assets/effect/a.webp" }] }), /同时包含原图和出图/);
  const five = Array.from({ length: 5 }, (_, i) => ({ before: `/assets/effect/a${i}.webp`, after: `/assets/effect/b${i}.webp` }));
  await assert.rejects(() => __test.validateTemplateBody(env, { ...base(), effect: five }), /最多 4 组/);
  await assert.rejects(() => __test.validateTemplateBody(env, { ...base(), effect: "not-json" }), /格式不正确/);
});
