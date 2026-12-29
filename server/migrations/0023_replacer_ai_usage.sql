-- 替换器 AI 精准替换：按天统计免费/付费次数（匿名按 IP，登录按账号；永久会员与管理员不计次）
CREATE TABLE IF NOT EXISTS replacer_ai_usage (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  day TEXT NOT NULL,                    -- 北京时间自然日 YYYY-MM-DD
  user_id INTEGER NOT NULL DEFAULT 0,   -- 0 表示未登录按 IP 计数
  ip TEXT NOT NULL DEFAULT '',          -- 未登录时的 CF-Connecting-IP；登录用户为空
  free_used INTEGER NOT NULL DEFAULT 0, -- 当天已用免费次数（上限 10）
  paid_used INTEGER NOT NULL DEFAULT 0, -- 当天积分付费次数（1 积分/次）
  updated_at INTEGER NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_replacer_ai_usage_key ON replacer_ai_usage(day, user_id, ip);
