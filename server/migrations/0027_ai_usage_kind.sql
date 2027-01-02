-- 替换器 AI 功能统一计次（必须登录，按账号统计）：
--   kind = 'replace'  AI 精准替换提示词
--   kind = 'recognize' 产品信息 AI 识别（上传包装/产品图片自动填写）
-- 每个功能每天前 3 次免费（free_used），超出后 5 积分/次（paid_used）；永久会员与管理员不限次数。
ALTER TABLE replacer_ai_usage ADD COLUMN kind TEXT NOT NULL DEFAULT 'replace';
CREATE INDEX IF NOT EXISTS idx_replacer_ai_usage_kind ON replacer_ai_usage(day, user_id, kind);
