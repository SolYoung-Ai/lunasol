import test from "node:test";
import assert from "node:assert/strict";
import { opcpayRequest, OpcpayError } from "../src/opcpay.js";

// Workers 不支持 fetch 的 redirect:"error"，客户端必须用 "manual" 并自行拒绝 3xx
test("opcpay 客户端使用 redirect:manual，且遇到 3xx 重定向直接拒绝", async () => {
  const realFetch = globalThis.fetch;
  let seen = null;
  try {
    globalThis.fetch = async (url, opt) => {
      seen = opt;
      return new Response(null, { status: 302, headers: { Location: "https://evil.example/x" } });
    };
    await assert.rejects(
      () => opcpayRequest({ opcpay_api_key: "k" }, "k", "/product"),
      (e) => e instanceof OpcpayError && e.code === "redirect_not_allowed" && e.status === 302,
    );
    assert.equal(seen.redirect, "manual");
    assert.notEqual(seen.redirect, "error");
  } finally {
    globalThis.fetch = realFetch;
  }
});

test("opcpay 客户端正常解析 JSON，错误响应带 retryable", async () => {
  const realFetch = globalThis.fetch;
  try {
    globalThis.fetch = async () => new Response(JSON.stringify({ capability_status: "ENABLED" }), { status: 200, headers: { "x-request-id": "r1" } });
    const ok = await opcpayRequest({ opcpay_api_key: "k" }, "k", "/product");
    assert.equal(ok.capability_status, "ENABLED");
    globalThis.fetch = async () =>
      new Response(JSON.stringify({ error: "busy", error_code: "rate_limited", retryable: true }), { status: 429, headers: { "x-request-id": "r2" } });
    await assert.rejects(
      () => opcpayRequest({ opcpay_api_key: "k" }, "k", "/consume", {}),
      (e) => e instanceof OpcpayError && e.status === 429 && e.code === "rate_limited" && e.retryable === true && e.requestId === "r2",
    );
  } finally {
    globalThis.fetch = realFetch;
  }
});
