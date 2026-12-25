-- 导航仅保留设计相关分类：移除人像写真 / 室内空间 / 服装穿搭 / 食品摄影 / 插画风格 / 视频封面与分镜及其占位模板
DELETE FROM unlocks WHERE template_id IN (
  SELECT id FROM templates WHERE cat IN ('portrait', 'interior', 'fashion', 'food', 'illustration', 'video')
);
DELETE FROM favorites WHERE template_id IN (
  SELECT id FROM templates WHERE cat IN ('portrait', 'interior', 'fashion', 'food', 'illustration', 'video')
);
DELETE FROM templates WHERE cat IN ('portrait', 'interior', 'fashion', 'food', 'illustration', 'video');
DELETE FROM categories WHERE id IN ('portrait', 'interior', 'fashion', 'food', 'illustration', 'video');
