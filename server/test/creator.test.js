import { test } from "node:test";
import assert from "node:assert/strict";
import { __test } from "../src/app.js";

test("共创提交：条目校验要求图片和中文提示词", () => {
  const { creatorItemsFromBody } = __test;
  assert.throws(() => creatorItemsFromBody([]), (e) => e.status === 400);
  assert.throws(() => creatorItemsFromBody([{ image: "", promptZh: "abc" }]), (e) => e.status === 400);
  assert.throws(() => creatorItemsFromBody([{ image: "/api/media/covers/a.png", promptZh: "" }]), (e) => e.status === 400);
  const out = creatorItemsFromBody([
    { image: "/api/media/covers/a.png", promptZh: "  中文提示词 ", promptEn: "en", params: "p", tips: "t", title: " 封面 " },
  ]);
  assert.deepEqual(out, [
    {
      title: "封面",
      image: "/api/media/covers/a.png",
      promptZh: "中文提示词",
      promptEn: "en",
      params: "p",
      tips: "t",
    },
  ]);
  assert.throws(
    () => creatorItemsFromBody([{ image: "javascript:alert(1)", promptZh: "x" }]),
    (e) => e.status === 400,
  );
});

test("共创提交：积分奖励区间为 50–100", () => {
  assert.equal(__test.CREATOR_POINTS_MIN, 50);
  assert.equal(__test.CREATOR_POINTS_MAX, 100);
});

test("共创提交：视图解析 items/tags JSON 并带出状态字段", () => {
  const v = __test.creatorSubmissionView({
    id: 1,
    user_id: 2,
    user_email: "a@b.com",
    title: "测试",
    cat: "detail",
    items: '[{"image":"/api/media/a.png","promptZh":"x"}]',
    tags: '["详情页"]',
    status: "approved",
    points_awarded: 60,
    reviewed_at: 100,
    created_at: 1,
    updated_at: 2,
  });
  assert.equal(v.items.length, 1);
  assert.deepEqual(v.tags, ["详情页"]);
  assert.equal(v.status, "approved");
  assert.equal(v.pointsAwarded, 60);
  assert.equal(v.userEmail, "a@b.com");
});
