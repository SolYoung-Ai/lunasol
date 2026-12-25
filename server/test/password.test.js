import { test } from "node:test";
import assert from "node:assert/strict";
import {
  hashPassword,
  verifyPassword,
  validatePassword,
  DUMMY_PASSWORD_HASH,
  PASSWORD_ITERATIONS,
} from "../src/password.js";
import { passwordMailContent, codeMailContent, sendVerificationEmail } from "../src/aliyun.js";

test("validatePassword 校验长度与字符组合", () => {
  assert.equal(validatePassword("abc12345"), "");
  assert.equal(validatePassword("Design2026!"), "");
  assert.ok(validatePassword("").includes("请输入密码"));
  assert.ok(validatePassword("1234567").includes("8-64"));
  assert.ok(validatePassword("abcdefgh").includes("字母和数字"));
  assert.ok(validatePassword("12345678").includes("字母和数字"));
  assert.ok(validatePassword("a1".repeat(33)).includes("8-64"));
  assert.ok(validatePassword("abc1234\n5").includes("不支持"));
  assert.ok(validatePassword(null).includes("请输入密码"));
});

test("密码哈希可验证、加盐且不保存明文", async () => {
  const h1 = await hashPassword("Design2026!", 2000);
  const h2 = await hashPassword("Design2026!", 2000);
  assert.notEqual(h1, h2);
  assert.ok(h1.startsWith("pbkdf2_sha256$2000$"));
  assert.equal(h1.includes("Design2026!"), false);
  assert.equal(await verifyPassword("Design2026!", h1), true);
  assert.equal(await verifyPassword("Design2026!", h2), true);
  assert.equal(await verifyPassword("Design2026", h1), false);
  assert.equal(await verifyPassword("design2026!", h1), false);
});

test("verifyPassword 拒绝篡改或非法存储格式", async () => {
  const h = await hashPassword("Design2026!", 2000);
  const parts = h.split("$");
  const tampered = `${parts[0]}$${parts[1]}$${parts[2]}$${parts[3].slice(0, -2)}AA`;
  assert.equal(await verifyPassword("Design2026!", tampered), false);
  assert.equal(await verifyPassword("Design2026!", ""), false);
  assert.equal(await verifyPassword("Design2026!", "plain$Design2026!"), false);
  assert.equal(await verifyPassword("Design2026!", `pbkdf2_sha256$1$${parts[2]}$${parts[3]}`), false);
  assert.equal(await verifyPassword("Design2026!", null), false);
  assert.equal(await verifyPassword(null, h), false);
});

test("默认迭代次数与假哈希可用于防枚举比较", async () => {
  const h = await hashPassword("Design2026!");
  assert.ok(h.startsWith(`pbkdf2_sha256$${PASSWORD_ITERATIONS}$`));
  assert.equal(await verifyPassword("Design2026!", h), true);
  assert.equal(await verifyPassword("Design2026!", DUMMY_PASSWORD_HASH), false);
  assert.ok(DUMMY_PASSWORD_HASH.startsWith(`pbkdf2_sha256$${PASSWORD_ITERATIONS}$`));
});

test("密码重置邮件文案与登录验证码区分开", async () => {
  const pw = passwordMailContent("654321");
  assert.ok(pw.html.includes("654321"));
  assert.ok(pw.html.includes("重置密码"));
  assert.ok(pw.text.includes("654321"));
  const login = codeMailContent("654321");
  assert.ok(login.text.includes("登录验证码"));
  assert.equal(login.text.includes("重置密码"), false);
  const dry = await sendVerificationEmail({ ALIYUN_MAIL_DRY_RUN: "1" }, "u@example.com", "654321", "password");
  assert.equal(dry.ok, true);
});
