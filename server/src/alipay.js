// 支付宝开放平台 RSA2 签名 / 验签与电脑网站支付、手机网站支付下单链接
import { b64ToBytes, bytesToB64 } from "./util.js";

const enc = new TextEncoder();

function keyBody(key) {
  return String(key || "")
    .replace(/\\n/g, "\n")
    .replace(/-----BEGIN [^-]+-----/g, "")
    .replace(/-----END [^-]+-----/g, "")
    .replace(/\s+/g, "");
}

function derLen(n) {
  if (n < 128) return [n];
  if (n < 256) return [0x81, n];
  if (n < 65536) return [0x82, n >> 8, n & 255];
  return [0x83, (n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function concatBytes(...parts) {
  const total = parts.reduce((s, p) => s + p.length, 0);
  const out = new Uint8Array(total);
  let off = 0;
  for (const p of parts) {
    out.set(p, off);
    off += p.length;
  }
  return out;
}

const RSA_OID = [0x06, 0x09, 0x2a, 0x86, 0x48, 0x86, 0xf7, 0x0d, 0x01, 0x01, 0x01];

/** PKCS#1 私钥 DER 包一层 PKCS#8，兼容支付宝密钥工具导出的两种私钥格式 */
function pkcs1ToPkcs8(der) {
  const version = new Uint8Array([0x02, 0x01, 0x00]);
  const algId = new Uint8Array([0x30, 0x0d, ...RSA_OID, 0x05, 0x00]);
  const octet = concatBytes(new Uint8Array([0x04, ...derLen(der.length)]), der);
  const inner = concatBytes(version, algId, octet);
  return concatBytes(new Uint8Array([0x30, ...derLen(inner.length)]), inner);
}

function looksLikePkcs8(der) {
  outer: for (let i = 0; i + RSA_OID.length <= der.length; i++) {
    for (let j = 0; j < RSA_OID.length; j++) {
      if (der[i + j] !== RSA_OID[j]) continue outer;
    }
    return true;
  }
  return false;
}

export async function importPrivateKey(pem) {
  let der = b64ToBytes(keyBody(pem));
  if (!looksLikePkcs8(der)) der = pkcs1ToPkcs8(der);
  return crypto.subtle.importKey(
    "pkcs8",
    der,
    { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
    false,
    ["sign"],
  );
}

export async function importPublicKey(pem) {
  const der = b64ToBytes(keyBody(pem));
  return crypto.subtle.importKey(
    "spki",
    der,
    { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
    false,
    ["verify"],
  );
}

/**
 * 待签名/待验签串：按 key 字典序排序，跳过 exclude 里的字段与空值，用原始值 key=value& 拼接。
 * 请求签名排除 sign；异步通知验签排除 sign、sign_type。
 */
export function alipaySignContent(params, exclude) {
  const skip = new Set(exclude);
  return Object.keys(params)
    .filter((k) => !skip.has(k) && params[k] !== undefined && params[k] !== null && params[k] !== "")
    .sort()
    .map((k) => `${k}=${params[k]}`)
    .join("&");
}

export async function signAlipayParams(params, privateKeyPem) {
  const content = alipaySignContent(params, ["sign"]);
  const key = await importPrivateKey(privateKeyPem);
  const sig = await crypto.subtle.sign("RSASSA-PKCS1-v1_5", key, enc.encode(content));
  return bytesToB64(new Uint8Array(sig));
}

export async function verifyAlipayNotifySign(params, publicKeyPem) {
  const sign = params && params.sign;
  if (!sign) return false;
  if (params.sign_type && params.sign_type !== "RSA2") return false;
  try {
    const content = alipaySignContent(params, ["sign", "sign_type"]);
    const key = await importPublicKey(publicKeyPem);
    const ok = await crypto.subtle.verify(
      "RSASSA-PKCS1-v1_5",
      key,
      b64ToBytes(sign),
      enc.encode(content),
    );
    return !!ok;
  } catch {
    return false;
  }
}

export function alipayTimestamp(date = new Date()) {
  const d = new Date(date.getTime() + 8 * 3600 * 1000);
  return d.toISOString().slice(0, 19).replace("T", " ");
}

export function alipayConfigured(env) {
  return !!(env.ALIPAY_APP_ID && env.ALIPAY_PRIVATE_KEY && env.ALIPAY_PUBLIC_KEY);
}

export async function buildAlipayPayUrl({
  gateway,
  appId,
  method,
  privateKey,
  notifyUrl,
  returnUrl,
  outTradeNo,
  totalAmount,
  subject,
}) {
  const isWap = method === "alipay.trade.wap.pay";
  const bizContent = JSON.stringify({
    out_trade_no: outTradeNo,
    total_amount: totalAmount,
    subject,
    product_code: isWap ? "QUICK_WAP_WAY" : "FAST_INSTANT_TRADE_PAY",
    timeout_express: "30m",
  });
  const params = {
    app_id: appId,
    method,
    format: "JSON",
    charset: "utf-8",
    sign_type: "RSA2",
    timestamp: alipayTimestamp(),
    version: "1.0",
    notify_url: notifyUrl,
    return_url: returnUrl,
    biz_content: bizContent,
  };
  const sign = await signAlipayParams(params, privateKey);
  const search = new URLSearchParams({ ...params, sign }).toString();
  const base = String(gateway || "https://openapi.alipay.com/gateway.do").replace(/\?+$/, "");
  return `${base}?${search}`;
}
