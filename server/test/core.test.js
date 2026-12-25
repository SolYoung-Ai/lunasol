import { test } from "node:test";
import assert from "node:assert/strict";
import { PLANS, findPlan, publicPlans, TEMPLATE_POINTS } from "../src/plans.js";
import { isValidEmail, normalizeEmail, yuanToCents, safeEqual, sha256Hex, hmacSha256Hex } from "../src/util.js";
import { codeMailContent, sendVerificationEmail, mailConfigured } from "../src/aliyun.js";

test("套餐价格与商业模式保持不变", () => {
  assert.deepEqual(
    PLANS.map((p) => [p.id, p.price, p.priceCents, p.points, p.forever]),
    [
      ["p100", 10, 1000, 100, false],
      ["p350", 30, 3000, 350, false],
      ["p600", 50, 5000, 600, false],
      ["forever", 299, 29900, 0, true],
    ],
  );
  assert.equal(findPlan("forever").priceCents, 29900);
  assert.equal(findPlan("nope"), null);
  assert.equal(publicPlans().length, 4);
  assert.equal("priceCents" in publicPlans()[0], false);
  assert.equal(TEMPLATE_POINTS, 20);
});

test("yuanToCents 严格解析金额", () => {
  assert.equal(yuanToCents("10.00"), 1000);
  assert.equal(yuanToCents("299"), 29900);
  assert.equal(yuanToCents("0.01"), 1);
  assert.equal(yuanToCents("10.5"), 1050);
  assert.equal(yuanToCents("10.005"), null);
  assert.equal(yuanToCents("-1.00"), null);
  assert.equal(yuanToCents("abc"), null);
  assert.equal(yuanToCents(""), null);
  assert.equal(yuanToCents("1e3"), null);
});

test("邮箱校验与归一化", () => {
  assert.equal(normalizeEmail("  User@Example.COM "), "user@example.com");
  assert.equal(isValidEmail("user@example.com"), true);
  assert.equal(isValidEmail("a+b@sub.example.cn"), true);
  assert.equal(isValidEmail("bad"), false);
  assert.equal(isValidEmail("a b@example.com"), false);
  assert.equal(isValidEmail("user@example.com\r\nBcc:x@y.com"), false);
  assert.equal(isValidEmail("<script>@x.com"), false);
});

test("哈希与常数时间比较", async () => {
  assert.equal(
    await sha256Hex("abc"),
    "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad",
  );
  const h1 = await hmacSha256Hex("secret", "user@example.com:123456");
  const h2 = await hmacSha256Hex("secret", "user@example.com:123456");
  assert.equal(h1, h2);
  assert.notEqual(h1, await hmacSha256Hex("secret", "user@example.com:123457"));
  assert.equal(safeEqual(h1, h2), true);
  assert.equal(safeEqual("abc", "abd"), false);
  assert.equal(safeEqual("abc", "abcd"), false);
});

test("验证码邮件内容包含验证码，未配置时明确报错，dry-run 不发网络请求", async () => {
  const mail = codeMailContent("012345");
  assert.ok(mail.html.includes("012345"));
  assert.ok(mail.text.includes("012345"));
  assert.equal(mailConfigured({}), false);
  assert.equal(mailConfigured({ ALIYUN_MAIL_ACCESS_KEY_ID: "a", ALIYUN_MAIL_ACCESS_KEY_SECRET: "b", ALIYUN_MAIL_ACCOUNT: "c" }), true);

  const missing = await sendVerificationEmail({}, "u@example.com", "123456");
  assert.equal(missing.ok, false);
  assert.ok(missing.error.includes("尚未配置"));

  const dry = await sendVerificationEmail({ ALIYUN_MAIL_DRY_RUN: "1" }, "u@example.com", "123456");
  assert.equal(dry.ok, true);
  assert.equal(dry.dryRun, true);
});
