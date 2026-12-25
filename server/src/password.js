// 登录密码：PBKDF2-HMAC-SHA256 加盐哈希（WebCrypto，Workers 与 Node 通用）
// 存储格式：pbkdf2_sha256$<iterations>$<salt_b64url>$<hash_b64url>

const enc = new TextEncoder();
export const PASSWORD_MIN = 8;
export const PASSWORD_MAX = 64;
export const PASSWORD_ITERATIONS = 100000;

function bytesToB64Url(bytes) {
  let bin = "";
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function b64UrlToBytes(str) {
  const s = String(str).replace(/-/g, "+").replace(/_/g, "/");
  const pad = s.length % 4 ? "=".repeat(4 - (s.length % 4)) : "";
  const bin = atob(s + pad);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

/** 校验密码强度：返回中文错误文案，合法返回空字符串 */
export function validatePassword(password) {
  if (typeof password !== "string" || !password) return "请输入密码";
  if (password.length < PASSWORD_MIN || password.length > PASSWORD_MAX) {
    return `密码长度需为 ${PASSWORD_MIN}-${PASSWORD_MAX} 位`;
  }
  if (!/[A-Za-z]/.test(password) || !/\d/.test(password)) return "密码需同时包含字母和数字";
  if (/[\u0000-\u001f\u007f]/.test(password)) return "密码包含不支持的字符";
  return "";
}

async function deriveBits(password, salt, iterations) {
  const key = await crypto.subtle.importKey("raw", enc.encode(password), "PBKDF2", false, ["deriveBits"]);
  return crypto.subtle.deriveBits(
    { name: "PBKDF2", salt, iterations, hash: "SHA-256" },
    key,
    256,
  );
}

export async function hashPassword(password, iterations = PASSWORD_ITERATIONS) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const bits = new Uint8Array(await deriveBits(password, salt, iterations));
  return `pbkdf2_sha256$${iterations}$${bytesToB64Url(salt)}$${bytesToB64Url(bits)}`;
}

export async function verifyPassword(password, stored) {
  if (typeof password !== "string" || typeof stored !== "string") return false;
  const parts = stored.split("$");
  if (parts.length !== 4 || parts[0] !== "pbkdf2_sha256") return false;
  const iterations = Number(parts[1]);
  if (!Number.isInteger(iterations) || iterations < 1000 || iterations > 2000000) return false;
  let salt;
  let expected;
  try {
    salt = b64UrlToBytes(parts[2]);
    expected = b64UrlToBytes(parts[3]);
  } catch {
    return false;
  }
  if (salt.length < 8 || expected.length !== 32) return false;
  const actual = new Uint8Array(await deriveBits(password, salt, iterations));
  let diff = actual.length ^ expected.length;
  for (let i = 0; i < actual.length; i++) diff |= actual[i] ^ (expected[i] || 0);
  return diff === 0;
}

// 固定假哈希：邮箱不存在或未设密码时也跑一遍同成本派生，避免时间侧信道
const DUMMY_SALT = bytesToB64Url(new Uint8Array(16));
const DUMMY_HASH = bytesToB64Url(new Uint8Array(32));
export const DUMMY_PASSWORD_HASH = `pbkdf2_sha256$${PASSWORD_ITERATIONS}$${DUMMY_SALT}$${DUMMY_HASH}`;
