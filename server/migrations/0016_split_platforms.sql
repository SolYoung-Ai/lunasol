-- 拆分合并的平台预设：淘宝·天猫 → 淘宝 / 天猫；小红书·抖音 → 小红书 / 抖音，让每个平台各有独立图标与规格
UPDATE platform_presets SET name = '淘宝', icon = '/assets/platforms/taobao.svg',
  requirements = '主图使用 1:1 正方形，800×800 px 起、推荐 1200×1200 px；竖版信息流 / 手淘推荐位可用 3:4 比例（如 800×1200、900×1200 或 1242×1660）。
JPG/PNG、单张不超过 3MB，画面清晰无水印、无边框、无拼图；白底图需纯白背景、主体居中、无文字边框。
文案使用简体中文，避免"最、第一、顶级、国家级"等极限词与虚假比价、夸大功效宣称；食品 / 美妆 / 保健等类目不得宣称医疗效果。
禁止二维码、微信号、电话、外部平台 Logo 或站外引流信息；不得出现其他品牌标识与未授权素材。',
  updated_at = CAST(strftime('%s','now') AS INTEGER) * 1000
WHERE name = '淘宝·天猫';

UPDATE platform_presets SET name = '小红书', icon = '/assets/platforms/xiaohongshu.svg', sort_order = 5,
  requirements = '封面 / 图文首图使用 3:4 竖版 1080×1440 px，单条笔记最多 9 张图，建议首图做成完整封面。
主体居中偏上，四周留出安全边距，重要标题与卖点不要贴边、不遮挡主体；标题字控制在画面宽度 80% 以内。
图片内文字使用简体中文，标题简短有钩子、不超过两行；避免满屏贴字、牛皮癣式促销标签、低质拼接、黑边、模糊与水印。
禁止站外导流（微信号、二维码、电话、外部链接）、极限词与虚假 / 夸大功效宣称；不出现其他平台 Logo、未授权品牌或素材。',
  updated_at = CAST(strftime('%s','now') AS INTEGER) * 1000
WHERE name = '小红书·抖音';

INSERT INTO platform_presets (name, icon, ratio, size, language, requirements, enabled, sort_order, created_at, updated_at)
SELECT '天猫', '/assets/platforms/tmall.svg', '1:1', '1200×1200', '简体中文',
'天猫主图默认 1:1 正方形，800×800 px 起、推荐 1200×1200 px 以上；竖版主图 / 猜你喜欢可用 3:4（800×1200 或 900×1200）。
白底图要求纯白背景、主体居中、无文字、无边框、无水印；首图不得拼图、不得添加牛皮癣式促销贴纸或装饰边框。
文案使用简体中文，避免"最、第一、顶级、国家级"等极限词与虚假比价、夸大功效；品牌名、旗舰店 / 专营店标识需与实际资质一致，不盗用未授权品牌元素。
禁止二维码、微信号、电话、外部链接与其他平台 Logo；图片不超过 3MB，JPG/PNG 格式。',
1, 4, CAST(strftime('%s','now') AS INTEGER) * 1000, CAST(strftime('%s','now') AS INTEGER) * 1000
WHERE NOT EXISTS (SELECT 1 FROM platform_presets WHERE name = '天猫');

INSERT INTO platform_presets (name, icon, ratio, size, language, requirements, enabled, sort_order, created_at, updated_at)
SELECT '抖音', '/assets/platforms/douyin.svg', '3:4', '1080×1440', '简体中文',
'封面 / 图文使用 3:4 竖版 1080×1440 px；视频封面或 9:16 信息流场景请改为 9:16（1080×1920 px）并重新构图，主体避开右侧按钮与底部文案遮挡区。
重要标题和产品主体放在中间安全区（约画面中间 1080×1080 范围），上下留出平台标题与文案层位置，文字不贴边。
图片内文字使用简体中文，标题简短直接（3–8 个字）、对比度高、小屏可读；避免满屏贴字、低质拼接、黑边、模糊与水印。
禁止站外导流（微信号、二维码、电话、外链）、极限词与虚假 / 夸大功效宣称；不出现其他平台 Logo 与未授权素材。',
1, 6, CAST(strftime('%s','now') AS INTEGER) * 1000, CAST(strftime('%s','now') AS INTEGER) * 1000
WHERE NOT EXISTS (SELECT 1 FROM platform_presets WHERE name = '抖音');
