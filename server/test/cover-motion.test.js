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
