-- 共创计划 v2：统一 50% 返佣档位 + 入驻资料表单扩展
-- 1) 等级简化为单一档位：50%（保留 level 列以兼容旧数据，值统一为 1，不再有 30% / 40% 等级）
UPDATE advocate_profiles SET level = 1 WHERE level <> 1;
UPDATE advocate_commissions SET rate = 50 WHERE kind = 'order' AND status = 'pending';
-- 2) 入驻表单新增字段：推广渠道（多选，JSON 数组）、粉丝量级、主要平台账号/主页、推广方式、其他渠道说明、团队/身份说明
ALTER TABLE advocate_profiles ADD COLUMN channels TEXT NOT NULL DEFAULT '[]';
ALTER TABLE advocate_profiles ADD COLUMN audience_size TEXT NOT NULL DEFAULT '';
ALTER TABLE advocate_profiles ADD COLUMN platform_account TEXT NOT NULL DEFAULT '';
ALTER TABLE advocate_profiles ADD COLUMN promo_style TEXT NOT NULL DEFAULT '';
ALTER TABLE advocate_profiles ADD COLUMN channel_other TEXT NOT NULL DEFAULT '';
ALTER TABLE advocate_profiles ADD COLUMN bio TEXT NOT NULL DEFAULT '';
