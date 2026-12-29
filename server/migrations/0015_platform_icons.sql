-- 目标平台预设增加图标字段：详情页「目标平台」选择条显示平台图标（站内路径或 https 链接，后台可改）
ALTER TABLE platform_presets ADD COLUMN icon TEXT NOT NULL DEFAULT '';

UPDATE platform_presets SET icon = '/assets/platforms/amazon.svg' WHERE name = 'Amazon' AND icon = '';
UPDATE platform_presets SET icon = '/assets/platforms/shopee.svg' WHERE name = 'Shopee' AND icon = '';
UPDATE platform_presets SET icon = '/assets/platforms/taobao.svg' WHERE name = '淘宝·天猫' AND icon = '';
UPDATE platform_presets SET icon = '/assets/platforms/xiaohongshu.svg' WHERE name = '小红书·抖音' AND icon = '';
