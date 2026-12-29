import { test } from "node:test";
import assert from "node:assert/strict";
import { handleRequest, __test } from "../src/app.js";

const good = () => ({
  name: "Amazon",
  icon: "/assets/platforms/amazon.svg",
  color: "#FF9900",
  ratio: "1:1",
  size: "2000×2000",
  language: "英文（English）",
  requirements: "主图纯白背景，无文字。\n副图可用英文信息图。",
  enabled: true,
  sortOrder: 1,
});

test("平台预设校验：合法配置通过并规范化比例与换行", () => {
  const out = __test.validatePlatformFields({ ...good(), ratio: "1／1", requirements: "第一行\r\n第二行" });
  assert.equal(out.ratio, "1:1");
  assert.equal(out.icon, "/assets/platforms/amazon.svg");
  assert.equal(out.color, "#FF9900");
  assert.equal(__test.validatePlatformFields({ ...good(), color: "#ff0036" }).color, "#FF0036");
  assert.equal(__test.validatePlatformFields({ ...good(), color: "" }).color, "");
  assert.equal(__test.validatePlatformFields({ ...good(), icon: "" }).icon, "");
  assert.equal(__test.validatePlatformFields({ ...good(), icon: "https://cdn.example.com/a.svg" }).icon, "https://cdn.example.com/a.svg");
  assert.equal(out.requirements, "第一行\n第二行");
  assert.equal(out.enabled, 1);
  assert.equal(out.sortOrder, 1);
  const noEnabled = __test.validatePlatformFields({ ...good(), enabled: undefined, sortOrder: undefined });
  assert.equal(noEnabled.enabled, 1);
  assert.equal(noEnabled.sortOrder, null);
  const disabled = __test.validatePlatformFields({ ...good(), enabled: false });
  assert.equal(disabled.enabled, 0);
});

test("平台预设校验：非法字段被拒绝", () => {
  const bad = [
    { ...good(), name: "" },
    { ...good(), icon: "data:image/svg+xml;base64,PHN2Zz4=" },
    { ...good(), icon: "assets/platforms/amazon.svg" },
    { ...good(), color: "#FF00" },
    { ...good(), color: "red" },
    { ...good(), ratio: "1比1" },
    { ...good(), ratio: "3:0" },
    { ...good(), size: "" },
    { ...good(), language: "" },
    { ...good(), requirements: "   " },
    { ...good(), requirements: "长".repeat(2001) },
    { ...good(), sortOrder: -1 },
    { ...good(), sortOrder: 1.5 },
  ];
  for (const body of bad) {
    assert.throws(
      () => __test.validatePlatformFields(body),
      (e) => e.status === 400,
      JSON.stringify(body).slice(0, 80),
    );
  }
});

test("平台预设视图：前台不暴露启用状态与排序", () => {
  const pub = __test.platformPresetView(
    { id: 1, name: "Amazon", icon: "/assets/platforms/amazon.svg", color: "#FF9900", ratio: "1:1", size: "2000×2000", language: "英文", requirements: "x", enabled: 1, sort_order: 1 },
    false,
  );
  assert.deepEqual(pub, { id: 1, name: "Amazon", icon: "/assets/platforms/amazon.svg", color: "#FF9900", ratio: "1:1", size: "2000×2000", language: "英文", requirements: "x" });
  const adm = __test.platformPresetView(
    { id: 2, name: "Shopee", ratio: "1:1", size: "1200×1200", language: "英文", requirements: "y", enabled: 0, sort_order: 5 },
    true,
  );
  assert.equal(adm.enabled, false);
  assert.equal(adm.sortOrder, 5);
});

test("平台预设后台接口未登录返回 401", async () => {
  for (const [method, path] of [
    ["GET", "/api/admin/platforms"],
    ["POST", "/api/admin/platforms"],
    ["PUT", "/api/admin/platforms/1"],
    ["DELETE", "/api/admin/platforms/1"],
  ]) {
    const res = await handleRequest(new Request("https://api.test" + path, { method, body: method === "GET" || method === "DELETE" ? undefined : "{}" }), {});
    assert.equal(res.status, 401, `${method} ${path}`);
  }
});
