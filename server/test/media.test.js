import { test } from "node:test";
import assert from "node:assert/strict";
import { MAX_MEDIA_BYTES, sniffImageType, isValidMediaKey, buildMediaKey } from "../src/media.js";
import { handleRequest, __test } from "../src/app.js";

const PNG_HEAD = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);
const JPG_HEAD = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0]);
const GIF_HEAD = new Uint8Array([...Buffer.from("GIF89a"), 0, 0, 0, 0, 0, 0]);
const WEBP_HEAD = new Uint8Array([...Buffer.from("RIFF"), 0, 0, 0, 0, ...Buffer.from("WEBP")]);
const AVIF_HEAD = new Uint8Array([0, 0, 0, 24, ...Buffer.from("ftypavif"), 0, 0, 0, 0]);
const SVG_BYTES = new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg"></svg>');

test("图片类型按文件头识别，拒绝 SVG 等非位图", () => {
  assert.equal(sniffImageType(PNG_HEAD).mime, "image/png");
  assert.equal(sniffImageType(JPG_HEAD).ext, "jpg");
  assert.equal(sniffImageType(GIF_HEAD).mime, "image/gif");
  assert.equal(sniffImageType(WEBP_HEAD).mime, "image/webp");
  assert.equal(sniffImageType(AVIF_HEAD).mime, "image/avif");
  assert.equal(sniffImageType(SVG_BYTES), null);
  assert.equal(sniffImageType(new Uint8Array(4)), null);
});

test("图片 key 生成与校验防止路径穿越", () => {
  const key = buildMediaKey("webp", new Date("2026-12-25T00:00:00Z"));
  assert.ok(key.startsWith("covers/2026/12/"));
  assert.equal(isValidMediaKey(key), true);
  assert.equal(isValidMediaKey("covers/2026/12/../../secret.png"), false);
  assert.equal(isValidMediaKey("covers/2026/12/short.png"), false);
  assert.equal(isValidMediaKey("covers/2026/12/abcdefghijklmno.svg"), false);
  assert.equal(isValidMediaKey("other/2026/12/abcdefghijklmno.png"), false);
});

test("上传接口需要管理员会话", async () => {
  const res = await handleRequest(new Request("https://api.test/api/admin/media", { method: "POST", body: "x" }), {});
  assert.equal(res.status, 401);
});

test("管理员上传图片后写入 KV 并返回站内地址", async () => {
  const puts = [];
  const env = {
    MEDIA: {
      async put(key, value, opts) {
        puts.push({ key, value, opts });
      },
    },
  };
  const form = new FormData();
  form.append("file", new File([PNG_HEAD], "cover.png", { type: "image/png" }));
  const req = new Request("https://api.test/api/admin/media", { method: "POST", body: form });
  const out = await __test.adminUploadMedia(req, env);
  assert.match(out.url, /^\/api\/media\/covers\/\d{4}\/\d{2}\/[A-Za-z0-9_-]+\.png$/);
  assert.equal(out.type, "image/png");
  assert.equal(out.size, PNG_HEAD.length);
  assert.equal(isValidMediaKey(out.key), true);
  assert.equal(puts.length, 1);
  assert.equal(puts[0].opts.metadata.contentType, "image/png");

  const bad = new FormData();
  bad.append("file", new File([SVG_BYTES], "x.svg", { type: "image/svg+xml" }));
  await assert.rejects(
    () => __test.adminUploadMedia(new Request("https://api.test/api/admin/media", { method: "POST", body: bad }), env),
    /仅支持/,
  );

  const huge = new FormData();
  huge.append("file", new File([new Uint8Array(MAX_MEDIA_BYTES + 1)], "big.png", { type: "image/png" }));
  await assert.rejects(
    () => __test.adminUploadMedia(new Request("https://api.test/api/admin/media", { method: "POST", body: huge }), env),
    /5MB/,
  );
});

test("公开读取图片并带长期缓存，非法或不存在返回 404", async () => {
  const key = "covers/2026/12/abcdefghijklmnop.png";
  const env = {
    MEDIA: {
      async getWithMetadata(k) {
        if (k !== key) return { value: null, metadata: null };
        return { value: PNG_HEAD.buffer.slice(0), metadata: { contentType: "image/png" } };
      },
    },
  };
  const ok = await handleRequest(new Request("https://api.test/api/media/" + key), env);
  assert.equal(ok.status, 200);
  assert.equal(ok.headers.get("Content-Type"), "image/png");
  assert.match(ok.headers.get("Cache-Control"), /immutable/);
  assert.equal(ok.headers.get("X-Content-Type-Options"), "nosniff");
  // 公开图片始终允许跨源读取（含无 Origin / 非白名单 Origin 的请求），供前端 fetch 后下载
  assert.equal(ok.headers.get("Access-Control-Allow-Origin"), "*");
  const cross = await handleRequest(
    new Request("https://api.test/api/media/" + key, { headers: { Origin: "https://evil.example" } }),
    env,
  );
  assert.equal(cross.headers.get("Access-Control-Allow-Origin"), "*");
  assert.equal((await ok.arrayBuffer()).byteLength, PNG_HEAD.length);

  const missing = await handleRequest(new Request("https://api.test/api/media/covers/2026/12/zzzzzzzzzzzzzzzz.png"), env);
  assert.equal(missing.status, 404);

  const bad = await handleRequest(new Request("https://api.test/api/media/covers/../secret.png"), env);
  assert.equal(bad.status, 404);
});
