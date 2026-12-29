-- 平台预设增加主题色：详情页「目标平台」每个选项用各自品牌色做底色，选中态为加深的品牌色（解决黑底上看不清图标的问题）
ALTER TABLE platform_presets ADD COLUMN color TEXT NOT NULL DEFAULT '';

UPDATE platform_presets SET color = '#FF9900' WHERE name = 'Amazon' AND color = '';
UPDATE platform_presets SET color = '#EE4D2D' WHERE name = 'Shopee' AND color = '';
UPDATE platform_presets SET color = '#FF5000' WHERE name = '淘宝' AND color = '';
UPDATE platform_presets SET color = '#FF0036' WHERE name = '天猫' AND color = '';
UPDATE platform_presets SET color = '#FF2442' WHERE name = '小红书' AND color = '';
UPDATE platform_presets SET color = '#161823' WHERE name = '抖音' AND color = '';
