import { test } from "node:test";
import assert from "node:assert/strict";
import { generateKeyPairSync, createSign, createVerify, createHmac } from "node:crypto";
import {
  alipaySignContent,
  signAlipayParams,
  verifyAlipayNotifySign,
  buildAlipayPayUrl,
  alipayTimestamp,
} from "../src/alipay.js";

function newKeyPair() {
  const { publicKey, privateKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
  return {
    privatePem: privateKey.export({ type: "pkcs8", format: "pem" }),
    publicPem: publicKey.export({ type: "spki", format: "pem" }),
    privateRawBase64: privateKey
      .export({ type: "pkcs8", format: "der" })
      .toString("base64")
      .replace(/(.{64})/g, "$1\n"),
    publicRawBase64: publicKey
      .export({ type: "spki", format: "der" })
      .toString("base64")
      .replace(/(.{64})/g, "$1\n"),
  };
}

test("signAlipayParams 使用 RSA2 签名且可用支付宝公钥验签", async () => {
  const keys = newKeyPair();
  const params = {
    app_id: "2021000000000000",
    method: "alipay.trade.page.pay",
    format: "JSON",
    charset: "utf-8",
    sign_type: "RSA2",
    timestamp: "2026-12-25 16:00:00",
    version: "1.0",
    notify_url: "https://api.example.com/api/pay/alipay/notify",
    biz_content: JSON.stringify({ out_trade_no: "LS1", total_amount: "10.00" }),
  };
  const sign = await signAlipayParams(params, keys.privatePem);
  assert.ok(sign);

  // 用 Node 原生 crypto 独立验签：请求签名包含 sign_type，排除 sign
  const content = alipaySignContent(params, ["sign"]);
  const verifier = createVerify("RSA-SHA256");
  verifier.update(content);
  assert.equal(verifier.verify(keys.publicPem, sign, "base64"), true);

  // 换字段应验签失败
  const verifier2 = createVerify("RSA-SHA256");
  verifier2.update(content.replace("10.00", "0.01"));
  assert.equal(verifier2.verify(keys.publicPem, sign, "base64"), false);
});

test("兼容无 PEM 头的裸 base64 密钥与 PKCS#1 私钥", async () => {
  const keys = newKeyPair();
  const params = { a: "1", b: "中文 值", sign_type: "RSA2" };
  const sign1 = await signAlipayParams(params, keys.privateRawBase64);
  assert.ok(sign1);

  const { privateKey, publicKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
  const pkcs1Pem = privateKey.export({ type: "pkcs1", format: "pem" });
  const spkiPem = publicKey.export({ type: "spki", format: "pem" });
  const sign2 = await signAlipayParams({ x: "y" }, pkcs1Pem);
  const verifier = createVerify("RSA-SHA256");
  verifier.update("x=y");
  assert.equal(verifier.verify(spkiPem, sign2, "base64"), true);
});

test("verifyAlipayNotifySign 验签成功、篡改失败、拒绝非 RSA2", async () => {
  const keys = newKeyPair();
  const notify = {
    app_id: "2021000000000000",
    out_trade_no: "LSABC123",
    trade_no: "202612252200140000000001",
    total_amount: "10.00",
    trade_status: "TRADE_SUCCESS",
    sign_type: "RSA2",
  };
  // 模拟支付宝用「支付宝私钥」签名：通知验签排除 sign 与 sign_type
  const content = alipaySignContent(notify, ["sign", "sign_type"]);
  const signer = createSign("RSA-SHA256");
  signer.update(content);
  const sign = signer.sign(keys.privatePem, "base64");
  const signed = { ...notify, sign };

  assert.equal(await verifyAlipayNotifySign(signed, keys.publicPem), true);
  assert.equal(await verifyAlipayNotifySign({ ...signed, total_amount: "0.01" }, keys.publicPem), false);
  assert.equal(await verifyAlipayNotifySign({ ...signed, sign_type: "RSA" }, keys.publicPem), false);
  assert.equal(await verifyAlipayNotifySign({ ...signed, sign: "" }, keys.publicPem), false);
  assert.equal(await verifyAlipayNotifySign(signed, "not-a-key"), false);
});

test("buildAlipayPayUrl 生成可验签的下单链接（page / wap）", async () => {
  const keys = newKeyPair();
  const urlStr = await buildAlipayPayUrl({
    gateway: "https://openapi.alipay.com/gateway.do",
    appId: "2021000000000000",
    method: "alipay.trade.page.pay",
    privateKey: keys.privatePem,
    notifyUrl: "https://api.example.com/api/pay/alipay/notify",
    returnUrl: "https://api.example.com/api/pay/alipay/return",
    outTradeNo: "LSORDER1",
    totalAmount: "299.00",
    subject: "LunaSol-永久订阅",
  });
  const url = new URL(urlStr);
  assert.equal(url.origin + url.pathname, "https://openapi.alipay.com/gateway.do");
  const params = Object.fromEntries(url.searchParams);
  assert.equal(params.app_id, "2021000000000000");
  assert.equal(params.method, "alipay.trade.page.pay");
  assert.equal(params.sign_type, "RSA2");
  const biz = JSON.parse(params.biz_content);
  assert.equal(biz.out_trade_no, "LSORDER1");
  assert.equal(biz.total_amount, "299.00");
  assert.equal(biz.product_code, "FAST_INSTANT_TRADE_PAY");

  const verifier = createVerify("RSA-SHA256");
  verifier.update(alipaySignContent(params, ["sign"]));
  assert.equal(verifier.verify(keys.publicPem, params.sign, "base64"), true);

  const wapUrl = new URL(
    await buildAlipayPayUrl({
      gateway: "https://openapi.alipay.com/gateway.do",
      appId: "2021000000000000",
      method: "alipay.trade.wap.pay",
      privateKey: keys.privatePem,
      notifyUrl: "https://api.example.com/notify",
      returnUrl: "https://api.example.com/return",
      outTradeNo: "LSORDER2",
      totalAmount: "10.00",
      subject: "LunaSol-入门积分包",
    }),
  );
  const wapParams = Object.fromEntries(wapUrl.searchParams);
  assert.equal(wapParams.method, "alipay.trade.wap.pay");
  assert.equal(JSON.parse(wapParams.biz_content).product_code, "QUICK_WAP_WAY");
});

test("alipaySignContent 排序、跳过空值", () => {
  assert.equal(alipaySignContent({ b: "2", a: "1", c: "", d: null }, ["sign"]), "a=1&b=2");
  const ts = alipayTimestamp(new Date("2026-12-25T08:00:00Z"));
  assert.equal(ts, "2026-12-25 16:00:00");
});

test("aliyun 签名与独立 HMAC-SHA1 实现一致", async () => {
  const { aliyunSignature, percentEncode } = await import("../src/aliyun.js");
  const params = {
    AccessKeyId: "test-ak",
    Action: "SingleSendMail",
    AccountName: "noreply@mail.example.com",
    ToAddress: "user@example.com",
    Subject: "LunaSol 登录验证码",
    SignatureNonce: "abc-123",
    Timestamp: "2026-12-25T08:00:00Z",
  };
  const sig = await aliyunSignature(params, "test-secret");
  const encoded = Object.keys(params)
    .sort()
    .map((k) => `${percentEncode(k)}=${percentEncode(params[k])}`)
    .join("&");
  const stringToSign = `POST&${percentEncode("/")}&${percentEncode(encoded)}`;
  const expected = createHmac("sha1", "test-secret&").update(stringToSign).digest("base64");
  assert.equal(sig, expected);
  assert.equal(percentEncode("a b!*()'~"), "a%20b%21%2A%28%29%27~");
});
