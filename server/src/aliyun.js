// 阿里云邮件推送（DirectMail SingleSendMail）验证码发信
// 签名算法：RPC 风格 HMAC-SHA1，与阿里云官方 SDK 一致。

export function percentEncode(str) {
  return encodeURIComponent(String(str == null ? "" : str))
    .replace(/!/g, "%21")
    .replace(/'/g, "%27")
    .replace(/\(/g, "%28")
    .replace(/\)/g, "%29")
    .replace(/\*/g, "%2A");
}

export async function aliyunSignature(params, secret) {
  const names = Object.keys(params).filter((k) => k !== "Signature").sort();
  const canonical = names.map((k) => `${percentEncode(k)}=${percentEncode(params[k])}`).join("&");
  const stringToSign = `POST&${percentEncode("/")}&${percentEncode(canonical)}`;
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(`${secret}&`),
    { name: "HMAC", hash: "SHA-1" },
    false,
    ["sign"],
  );
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(stringToSign));
  let bin = "";
  const bytes = new Uint8Array(sig);
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin);
}

export function mailConfigured(env) {
  return !!(env.ALIYUN_MAIL_ACCESS_KEY_ID && env.ALIYUN_MAIL_ACCESS_KEY_SECRET && env.ALIYUN_MAIL_ACCOUNT);
}

export function codeMailContent(code) {
  const html = `<div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI','PingFang SC','Microsoft YaHei',sans-serif;max-width:520px;margin:0 auto;padding:24px;color:#111">
  <h2 style="margin:0 0 16px;font-size:20px">LunaSol 登录验证码</h2>
  <p style="margin:0 0 16px;line-height:1.7;color:#555">你正在登录 / 注册 LunaSol 设计师 AI 工作台，请在页面中输入以下验证码：</p>
  <div style="margin:24px 0;padding:18px 20px;background:#f5f5f5;border-radius:12px;text-align:center">
    <span style="font-size:32px;font-weight:700;letter-spacing:6px;font-family:ui-monospace,SFMono-Regular,Menlo,monospace">${code}</span>
  </div>
  <p style="margin:0 0 8px;line-height:1.7;color:#888;font-size:13px">验证码 <strong>10 分钟</strong>内有效，仅可使用一次。若非本人操作，请忽略本邮件。</p>
  <p style="margin:0;padding-top:12px;border-top:1px solid #eee;line-height:1.7;color:#aaa;font-size:12px">LunaSol · 设计师 AI 工作台</p>
</div>`;
  const text = `LunaSol 登录验证码：${code}（10 分钟内有效，仅可使用一次）`;
  return { html, text };
}

export function passwordMailContent(code) {
  const html = `<div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI','PingFang SC','Microsoft YaHei',sans-serif;max-width:520px;margin:0 auto;padding:24px;color:#111">
  <h2 style="margin:0 0 16px;font-size:20px">LunaSol 设置 / 重置密码</h2>
  <p style="margin:0 0 16px;line-height:1.7;color:#555">你正在验证邮箱以设置或重置 LunaSol 登录密码，请在页面中输入以下验证码：</p>
  <div style="margin:24px 0;padding:18px 20px;background:#f5f5f5;border-radius:12px;text-align:center">
    <span style="font-size:32px;font-weight:700;letter-spacing:6px;font-family:ui-monospace,SFMono-Regular,Menlo,monospace">${code}</span>
  </div>
  <p style="margin:0 0 8px;line-height:1.7;color:#888;font-size:13px">验证码 <strong>10 分钟</strong>内有效，仅可使用一次。若非本人操作，请忽略本邮件，你的账号密码不会被修改。</p>
  <p style="margin:0;padding-top:12px;border-top:1px solid #eee;line-height:1.7;color:#aaa;font-size:12px">LunaSol · 设计师 AI 工作台</p>
</div>`;
  const text = `LunaSol 设置/重置密码验证码：${code}（10 分钟内有效，仅可使用一次；若非本人操作请忽略）`;
  return { html, text };
}

/**
 * 发送验证码邮件。失败返回 { ok:false, error }，不抛异常。
 * ALIYUN_MAIL_DRY_RUN=1 时只打日志不真正发信（仅限本地联调，生产不要设置）。
 */
export async function sendVerificationEmail(env, to, code, scene = "login") {
  const isPassword = scene === "password";
  if (env.ALIYUN_MAIL_DRY_RUN === "1") {
    console.log(`[lunasol][mail-dry-run] to=${to} scene=${scene} code=${code}`);
    return { ok: true, dryRun: true };
  }
  if (!mailConfigured(env)) {
    return { ok: false, error: "邮件服务尚未配置，暂无法发送验证码" };
  }
  const { html, text } = isPassword ? passwordMailContent(code) : codeMailContent(code);
  const params = {
    AccessKeyId: env.ALIYUN_MAIL_ACCESS_KEY_ID,
    Action: "SingleSendMail",
    AccountName: env.ALIYUN_MAIL_ACCOUNT,
    AddressType: "1",
    ReplyToAddress: "false",
    Subject: isPassword ? "LunaSol 设置/重置密码验证码" : "LunaSol 登录验证码",
    ToAddress: to,
    HtmlBody: html,
    TextBody: text,
    FromAlias: env.ALIYUN_MAIL_FROM_ALIAS || "LunaSol",
    ClickTrace: "0",
    Format: "JSON",
    RegionId: env.ALIYUN_MAIL_REGION_ID || "cn-hangzhou",
    SignatureMethod: "HMAC-SHA1",
    SignatureNonce: crypto.randomUUID(),
    SignatureVersion: "1.0",
    Timestamp: new Date().toISOString().replace(/\.\d+Z$/, "Z"),
    Version: "2015-11-23",
  };
  try {
    const signature = await aliyunSignature(params, env.ALIYUN_MAIL_ACCESS_KEY_SECRET);
    const body =
      Object.keys(params)
        .map((k) => `${percentEncode(k)}=${percentEncode(params[k])}`)
        .join("&") + `&Signature=${percentEncode(signature)}`;
    const res = await fetch("https://dm.aliyuncs.com/", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body,
    });
    const raw = await res.text();
    let data = {};
    try {
      data = JSON.parse(raw);
    } catch {
      /* 非 JSON 响应 */
    }
    if (!res.ok || data.Code) {
      const code = data.Code || `HTTP${res.status}`;
      const detail = data.Message || data.RequestId || raw.slice(0, 200);
      console.error("[lunasol][mail] send failed", code, detail);
      return { ok: false, error: "验证码邮件发送失败，请稍后重试" };
    }
    return { ok: true, requestId: data.RequestId || "" };
  } catch (e) {
    console.error("[lunasol][mail] network error", e && e.message);
    return { ok: false, error: "验证码邮件发送失败，请稍后重试" };
  }
}
