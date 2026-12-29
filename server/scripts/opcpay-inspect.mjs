#!/usr/bin/env node
// 一人付只读体检：读取服务端环境变量里的两把 API Key，调用 SDK 查询 capabilities / product。
// 不打印密钥、不创建购买入口、不核销。用法：npm run opcpay:inspect（会读取 server/.dev.vars）
import { opcpay } from "opcpay";

const base = process.env.opcpay_api_base || undefined;
const targets = [
  { channel: "points", label: "三档积分", env: "opcpay_api_key", key: process.env.opcpay_api_key },
  { channel: "forever", label: "永久买断", env: "opcpay_forever_api_key", key: process.env.opcpay_forever_api_key },
];
let configured = 0;
for (const t of targets) {
  if (!t.key || !t.key.trim()) {
    console.log(`[${t.channel}] ${t.label}：未配置环境变量 ${t.env}，跳过（占位已保留在 .dev.vars / wrangler secret）`);
    continue;
  }
  configured++;
  try {
    const pay = new opcpay({ apiKey: t.key.trim(), ...(base ? { baseURL: base } : {}) });
    const [caps, product] = await Promise.all([pay.capabilities(), pay.product()]);
    console.log(`\n[${t.channel}] ${t.label} · capabilities`);
    console.log(JSON.stringify({ api_version: caps.api_version, provider_configured: caps.provider_configured, capabilities: caps.capabilities, limitations: caps.limitations }, null, 2));
    console.log(`[${t.channel}] ${t.label} · product`);
    console.log(
      JSON.stringify(
        {
          capability_status: product.capability_status,
          product_name: product.product_name,
          billing_mode: product.billing_mode,
          quota_unit: product.quota_unit,
          reason_message: product.reason_message,
          charging_options: product.charging_options,
        },
        null,
        2,
      ),
    );
  } catch (e) {
    console.error(`[${t.channel}] ${t.label} 查询失败：${e.message}${e.code ? ` (${e.code})` : ""}${e.requestId ? ` request_id=${e.requestId}` : ""}`);
    process.exitCode = 1;
  }
}
if (!configured) {
  console.log("\n尚未检测到任何一人付 API Key。请把两把 Key 分别配置到服务端环境变量 opcpay_api_key（三档积分）与 opcpay_forever_api_key（永久买断），不要写入 Git、前端或日志。");
}
