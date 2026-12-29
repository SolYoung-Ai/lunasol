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

test("共创提交：联系方式校验（姓名、邮箱必填，电话/微信至少填一个）", () => {
  const { creatorContactFromBody } = __test;
  const ok = creatorContactFromBody({ contactName: " 小王 ", contactEmail: "a@b.com", contactPhone: "13800138000", contactWechat: "wx_abc" });
  assert.deepEqual(ok, { contactName: "小王", contactEmail: "a@b.com", contactPhone: "13800138000", contactWechat: "wx_abc" });
  assert.equal(creatorContactFromBody({ contactName: "小王", contactEmail: "a@b.com", contactWechat: "wx_abc" }).contactWechat, "wx_abc");
  assert.equal(creatorContactFromBody({ contactName: "小王", contactEmail: "a@b.com", contactPhone: "010-12345678" }).contactPhone, "010-12345678");
  assert.throws(() => creatorContactFromBody({ contactName: "", contactEmail: "a@b.com", contactPhone: "13800138000" }), (e) => e.status === 400);
  assert.throws(() => creatorContactFromBody({ contactName: "小王", contactEmail: "bad-email", contactPhone: "13800138000" }), (e) => e.status === 400);
  assert.throws(() => creatorContactFromBody({ contactName: "小王", contactEmail: "a@b.com" }), (e) => e.status === 400);
  assert.throws(() => creatorContactFromBody({ contactName: "小王", contactEmail: "a@b.com", contactPhone: "abc" }), (e) => e.status === 400);
});

test("共创提交：期望积分价格与视图新字段", () => {
  const { creatorPointsFromBody, creatorSubmissionView } = __test;
  assert.equal(creatorPointsFromBody({}), 0);
  assert.equal(creatorPointsFromBody({ points: "60" }), 60);
  assert.throws(() => creatorPointsFromBody({ points: 0 }), (e) => e.status === 400);
  assert.throws(() => creatorPointsFromBody({ points: 1.5 }), (e) => e.status === 400);
  assert.throws(() => creatorPointsFromBody({ points: 100000 }), (e) => e.status === 400);
  const v = creatorSubmissionView({
    id: 2,
    user_id: 3,
    title: "带联系方式",
    cat: "detail",
    cover: "/api/media/covers/a.png",
    points: 80,
    contact_name: "小王",
    contact_email: "a@b.com",
    contact_phone: "13800138000",
    contact_wechat: "wx_abc",
    items: "[]",
    tags: "[]",
    status: "pending",
    points_awarded: 0,
    created_at: 1,
    updated_at: 2,
  });
  assert.equal(v.cover, "/api/media/covers/a.png");
  assert.equal(v.points, 80);
  assert.equal(v.contactName, "小王");
  assert.equal(v.contactEmail, "a@b.com");
  assert.equal(v.contactPhone, "13800138000");
  assert.equal(v.contactWechat, "wx_abc");
});
