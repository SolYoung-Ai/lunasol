-- 兑换码：管理员在后台生成，用户在定价页兑换积分或永久会员
CREATE TABLE IF NOT EXISTS redeem_codes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  code TEXT NOT NULL UNIQUE,           -- 规范化兑换码：大写、无分隔符，如 LSABCD2345EFGH
  kind TEXT NOT NULL DEFAULT 'points', -- points 积分 / forever 永久会员
  points INTEGER NOT NULL DEFAULT 0,   -- 积分数量（forever 为 0）
  status TEXT NOT NULL DEFAULT 'active', -- active 未使用 / used 已使用 / disabled 已作废
  note TEXT NOT NULL DEFAULT '',
  created_by TEXT NOT NULL DEFAULT '', -- 生成的管理员邮箱
  created_at INTEGER NOT NULL,
  used_by INTEGER,
  used_at INTEGER,
  used_token TEXT NOT NULL DEFAULT ''  -- 本次兑换唯一标记：发放权益与标记已使用同批提交时精确匹配，防并发/重复发放
);
CREATE INDEX IF NOT EXISTS idx_redeem_codes_status ON redeem_codes(status, created_at);
CREATE INDEX IF NOT EXISTS idx_redeem_codes_used_by ON redeem_codes(used_by);
