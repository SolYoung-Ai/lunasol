-- 长图轮播比例由 3:4 统一调整为 9:16：存量长图轮播模板同步更新封面比例
UPDATE templates SET ratio = '9:16' WHERE cover_motion = 'long';
