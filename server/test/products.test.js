import { test } from "node:test";
import assert from "node:assert/strict";
import { normalizeProducts } from "../src/app.js";

const pid = (n = 1) => "prod_" + String(n).padStart(8, "0");

test("产品档案规范化：清理空白、控制字符、空字段", () => {
  const out = normalizeProducts([
    {
      id: pid(1),
      name: "  长白山人参礼盒\t ",
      fields: { 产品名: " 人参礼盒 ", 品牌: "", 规格: "500g\u0007 × 4 盒", 忽略: "   " },
      createdAt: 1700000000000.9,
      updatedAt: 1700000100000.2,
    },
  ]);
  assert.equal(out.length, 1);
  assert.equal(out[0].name, "长白山人参礼盒");
  assert.deepEqual(out[0].fields, { 产品名: "人参礼盒", 规格: "500g × 4 盒" });
  assert.equal(out[0].createdAt, 1700000000000);
  assert.equal(out[0].updatedAt, 1700000100000);
});

test("产品档案校验：非法输入被拒绝", () => {
  const bad = [
    null,
    "x",
    [{ id: "short", name: "a" }],
    [{ id: "bad id!!", name: "a" }],
    [{ id: pid(1), name: "  " }],
    [{ id: pid(1), name: "a" }, { id: pid(1), name: "b" }],
    Array.from({ length: 51 }, (_, i) => ({ id: pid(i + 1), name: "p" + i })),
  ];
  for (const input of bad) {
    let err = null;
    try {
      normalizeProducts(input);
    } catch (e) {
      err = e;
    }
    assert.ok(err, `应拒绝: ${JSON.stringify(input)}`);
    assert.equal(err.status, 400);
  }
});

test("产品档案字段数量与长度受限", () => {
  const many = {};
  for (let i = 0; i < 30; i++) many["字段" + i] = "值" + i;
  const out = normalizeProducts([{ id: pid(2), name: "x", fields: many }]);
  assert.equal(Object.keys(out[0].fields).length, 20);

  const long = { a: "x".repeat(600) };
  const trimmed = normalizeProducts([{ id: pid(3), name: "x", fields: long }]);
  assert.equal(trimmed[0].fields.a.length, 500);

  const huge = {};
  for (let i = 0; i < 20; i++) huge["字段名称很长很长很长很长" + i] = "值".repeat(499);
  assert.throws(() => normalizeProducts([{ id: pid(4), name: "x", fields: huge }]), /内容过长/);
});
