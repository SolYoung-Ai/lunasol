-- 替换器 AI 精准替换：匿名设备维度额度 + 未登录轮换 IP 仍受 IP 上限约束
-- 背景：原来未登录只按当日 IP 计数，同一台设备/同一浏览器换一个 IP（切换网络、代理、移动数据）就能重新拿到 10 次免费。
-- 设计：未登录免费额度 = head -1(设备指纹当日免费上限 10, 当日 IP 免费上限 10)；
--       正常用户既不会在同一 IP 换设备刷新（否则同一出口 IP 被共享滥用），也不会在同一设备换 IP 刷新。
CREATE TABLE IF NOT EXISTS replacer_ai_device_usage (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  day TEXT NOT NULL,                    -- 北京时间自然日 YYYY-MM-DD
  device TEXT NOT NULL,                 -- 未登录浏览器设备指纹（前端生成的随机 ID，仅用于额度计数）
  free_used INTEGER NOT NULL DEFAULT 0, -- 该设备当天已用免费次数
  last_ip TEXT NOT NULL DEFAULT '',     -- 最近一次使用时的 IP（便于排查，不参与额度聚合）
  updated_at INTEGER NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_replacer_ai_device_usage_key ON replacer_ai_device_usage(day, device);
