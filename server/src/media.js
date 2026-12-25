import { randomToken } from "./util.js";

// 封面图上传限制：单张不超过 5MB，只接受常见位图格式（不接受 SVG，避免脚本注入）
export const MAX_MEDIA_BYTES = 5 * 1024 * 1024;

/** 通过文件头识别图片真实类型，不信任客户端传来的 Content-Type */
export function sniffImageType(input) {
  const b = input instanceof Uint8Array ? input : new Uint8Array(input || []);
  if (b.length < 12) return null;
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return { ext: "jpg", mime: "image/jpeg" };
  if (
    b[0] === 0x89 &&
    b[1] === 0x50 &&
    b[2] === 0x4e &&
    b[3] === 0x47 &&
    b[4] === 0x0d &&
    b[5] === 0x0a &&
    b[6] === 0x1a &&
    b[7] === 0x0a
  ) {
    return { ext: "png", mime: "image/png" };
  }
  let head = "";
  for (let i = 0; i < 12; i++) head += String.fromCharCode(b[i]);
  if (head.startsWith("GIF87a") || head.startsWith("GIF89a")) return { ext: "gif", mime: "image/gif" };
  if (head.startsWith("RIFF") && head.slice(8, 12) === "WEBP") return { ext: "webp", mime: "image/webp" };
  if (head.slice(4, 8) === "ftyp" && /^avi[fs]$/.test(head.slice(8, 12))) return { ext: "avif", mime: "image/avif" };
  return null;
}

/** 校验存储 key，避免路径穿越或非法字符（模板封面 covers/、用户头像 avatars/） */
export function isValidMediaKey(key) {
  return /^(covers|avatars)\/\d{4}\/\d{2}\/[A-Za-z0-9_-]{12,48}\.(jpg|png|webp|gif|avif)$/.test(String(key || ""));
}

export function buildMediaKey(ext, now = new Date()) {
  const year = now.getUTCFullYear();
  const month = String(now.getUTCMonth() + 1).padStart(2, "0");
  const id = randomToken(18).replace(/[^A-Za-z0-9_-]/g, "").slice(0, 24);
  return `covers/${year}/${month}/${id}.${ext}`;
}

export function buildAvatarKey(ext, now = new Date()) {
  const year = now.getUTCFullYear();
  const month = String(now.getUTCMonth() + 1).padStart(2, "0");
  const id = randomToken(18).replace(/[^A-Za-z0-9_-]/g, "").slice(0, 24);
  return `avatars/${year}/${month}/${id}.${ext}`;
}
