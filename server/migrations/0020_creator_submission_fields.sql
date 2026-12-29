-- 共创投稿对齐后台模板字段：封面图、期望积分价格；补充提交人联系方式（仅管理员可见）
ALTER TABLE creator_submissions ADD COLUMN cover TEXT NOT NULL DEFAULT '';
ALTER TABLE creator_submissions ADD COLUMN points INTEGER NOT NULL DEFAULT 0;
ALTER TABLE creator_submissions ADD COLUMN contact_name TEXT NOT NULL DEFAULT '';
ALTER TABLE creator_submissions ADD COLUMN contact_email TEXT NOT NULL DEFAULT '';
ALTER TABLE creator_submissions ADD COLUMN contact_phone TEXT NOT NULL DEFAULT '';
ALTER TABLE creator_submissions ADD COLUMN contact_wechat TEXT NOT NULL DEFAULT '';
