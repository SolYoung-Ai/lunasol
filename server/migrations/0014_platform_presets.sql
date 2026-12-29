-- 模板详情页「目标平台」预设：复制提示词时按平台覆盖画幅比例、输出尺寸、图片文字语言与合规要求
-- 规格全部存库，管理员可在「管理后台 → 平台预设」随时修改；下方为上线前按各平台公开规则核对过的草稿值
CREATE TABLE IF NOT EXISTS platform_presets (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL UNIQUE,
  ratio TEXT NOT NULL DEFAULT '',
  size TEXT NOT NULL DEFAULT '',
  language TEXT NOT NULL DEFAULT '',
  requirements TEXT NOT NULL DEFAULT '',
  enabled INTEGER NOT NULL DEFAULT 1,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

INSERT INTO platform_presets (name, ratio, size, language, requirements, enabled, sort_order, created_at, updated_at)
SELECT 'Amazon', '1:1', '2000×2000', '英文（English）',
'主图（首图）必须纯白背景（RGB 255,255,255），仅展示产品本体一次，产品约占画面 85%，无文字、Logo/徽标、水印、边框、色块、道具、拼图或联系方式。
图片中不得出现促销价格、折扣、包邮、销量/评价/星级、"Best Seller" 等营销宣称，也不得出现外部链接、二维码、平台 Logo 或他人品牌。
副图（第 2 张起）可加入场景、尺寸、细节、卖点信息图，但文字必须为英文，且不得出现价格、促销、评价、联系方式或夸张对比。
最长边需在 500–10,000 px 之间，建议不低于 1600 px 以支持放大；使用 JPEG/PNG/TIFF 格式、sRGB、清晰无锯齿；禁止添加边框。',
1, 1, CAST(strftime('%s','now') AS INTEGER) * 1000, CAST(strftime('%s','now') AS INTEGER) * 1000
WHERE NOT EXISTS (SELECT 1 FROM platform_presets WHERE name = 'Amazon');

INSERT INTO platform_presets (name, ratio, size, language, requirements, enabled, sort_order, created_at, updated_at)
SELECT 'Shopee', '1:1', '1200×1200', '站点语言或英文（不得出现中文）',
'主图使用 1:1 正方形，建议不低于 800×800 px（推荐 1200×1200 px），JPG/PNG，单张不超过 2MB。
首图干净简洁：白色或纯色背景，产品居中且主体占画面 70% 以上，不加边框、水印、拼图、平台 Logo 或遮挡主体的贴纸。
图片文字只使用站点当地语言（英语 / 马来语 / 泰语 / 越南语 / 印尼语 / 菲律宾语等）或英文，不得出现中文。
禁止"促销 / 折扣 / 包邮 / 爆款 / 第一 / 最低价"等促销与夸大宣称，不出现价格、评价星级、二维码、联系方式、外部链接或其他平台 Logo。',
1, 2, CAST(strftime('%s','now') AS INTEGER) * 1000, CAST(strftime('%s','now') AS INTEGER) * 1000
WHERE NOT EXISTS (SELECT 1 FROM platform_presets WHERE name = 'Shopee');

INSERT INTO platform_presets (name, ratio, size, language, requirements, enabled, sort_order, created_at, updated_at)
SELECT '淘宝·天猫', '1:1', '1200×1200', '简体中文',
'主图默认 1:1 正方形，800×800 px 起、推荐 1200×1200 px；竖版信息流 / 手淘推荐位可用 3:4 比例（如 800×1200、900×1200 或 1242×1660）。
JPG/PNG、单张不超过 3MB，画面清晰无水印、无边框、无拼图；白底图需纯白背景、主体居中、无文字边框。
文案使用简体中文，避免"最、第一、顶级、国家级"等极限词与虚假比价、夸大功效宣称；食品 / 美妆 / 保健等类目不得宣称医疗效果。
禁止二维码、微信号、电话、外部平台 Logo 或站外引流信息；不得出现其他品牌标识与未授权素材。',
1, 3, CAST(strftime('%s','now') AS INTEGER) * 1000, CAST(strftime('%s','now') AS INTEGER) * 1000
WHERE NOT EXISTS (SELECT 1 FROM platform_presets WHERE name = '淘宝·天猫');

INSERT INTO platform_presets (name, ratio, size, language, requirements, enabled, sort_order, created_at, updated_at)
SELECT '小红书·抖音', '3:4', '1080×1440', '简体中文',
'封面 / 图文配图使用 3:4 竖版 1080×1440 px；抖音视频封面或 9:16 信息流场景请改为 9:16（1080×1920 px）并重新构图。
画面主体居中偏上、四周留出安全边距，重要标题与卖点不要贴边，下 1/3 与右侧避开平台按钮和文案遮挡区。
图片内文字使用简体中文，标题简短有钩子、不超过两行；不要满屏贴字、牛皮癣式促销标签或低质拼接、黑边、模糊、水印。
禁止站外导流（微信号、二维码、电话、外部链接）、极限词与虚假 / 夸大功效宣称；不出现其他平台 Logo、未授权品牌或素材。',
1, 4, CAST(strftime('%s','now') AS INTEGER) * 1000, CAST(strftime('%s','now') AS INTEGER) * 1000
WHERE NOT EXISTS (SELECT 1 FROM platform_presets WHERE name = '小红书·抖音');
