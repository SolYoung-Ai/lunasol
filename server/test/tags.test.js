import { test } from "node:test";
import assert from "node:assert/strict";
import { MAX_TAGS, MAX_TAG_LEN, parseTags, normalizeTags, tagsToDb } from "../src/tags.js";

test("parseTags 支持多种分隔符、井号前缀并去重", () => {
  assert.deepEqual(parseTags("电商, 主图，高转化  #电商"), ["电商", "主图", "高转化"]);
  assert.deepEqual(parseTags(["Logo", "logo", "品牌、极简"]), ["Logo", "品牌", "极简"]);
  assert.deepEqual(parseTags(""), []);
  assert.deepEqual(parseTags(null), []);
});

test("normalizeTags 拒绝超长标签与超量标签", () => {
  assert.deepEqual(normalizeTags("电商 主图"), ["电商", "主图"]);
  assert.throws(() => normalizeTags("一".repeat(MAX_TAG_LEN + 1)), /不能超过/);
  const many = Array.from({ length: MAX_TAGS + 1 }, (_, i) => `标签${i}`).join(",");
  assert.throws(() => normalizeTags(many), /最多填写/);
  assert.equal(normalizeTags(many.split(",").slice(0, MAX_TAGS).join(",")).length, MAX_TAGS);
});

test("tagsToDb 与 parseTags 可往返", () => {
  const tags = ["电商", "国潮", "Midjourney"];
  assert.equal(tagsToDb(tags), "电商,国潮,Midjourney");
  assert.deepEqual(parseTags(tagsToDb(tags)), tags);
  assert.equal(tagsToDb(undefined), "");
});
