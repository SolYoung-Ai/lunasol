-- 初始分类与示例模板（占位内容，待 SolYoung 提供真实模板与封面图后在后台替换）
INSERT INTO categories (id, name, icon, color, sort_order) VALUES
  ('ecommerce', '电商主图', '🛍️', '#f59e0b', 1),
  ('detail', '商品详情页', '📄', '#06b6d4', 2),
  ('poster', '海报设计', '🎨', '#ec4899', 3),
  ('packaging', '产品包装', '📦', '#8b5cf6', 4),
  ('logo', 'Logo 与品牌', '◆', '#111827', 5),
  ('social', '社交媒体图', '📱', '#ef4444', 6),
  ('portrait', '人像写真', '📸', '#f97316', 7),
  ('interior', '室内空间', '🛋️', '#10b981', 8),
  ('fashion', '服装穿搭', '👗', '#d946ef', 9),
  ('food', '食品摄影', '🍜', '#eab308', 10),
  ('illustration', '插画风格', '✏️', '#3b82f6', 11),
  ('video', '视频封面与分镜', '🎬', '#6366f1', 12);

INSERT INTO templates (id, cat, title, tool, points, cover, icon, color, prompt_zh, prompt_en, params, tips, unlocks, favs, created, created_at, updated_at) VALUES
  (1, 'ecommerce', '电商主图示例模板 · 高转化版', '即梦', 10, '', '🛍️', '#f59e0b', '【示例提示词，待替换】电商主图：主体清晰居中，高级感配色，柔和光影，留白构图，商业级质感，4K 高清。', '[Sample prompt, to be replaced] 电商主图, centered subject, premium color palette, soft lighting, negative space, commercial quality, 4K.', '比例 3:4 / 风格：写实高级 / 质量：高', '先替换主体与品牌色，再微调光影关键词；生成后挑选构图最干净的一张精修。', 120, 40, '2026-12-25', 1798156800000, 1798156800000),
  (2, 'detail', '商品详情页示例模板 · 高转化版', 'Midjourney', 20, '', '📄', '#06b6d4', '【示例提示词，待替换】商品详情页：主体清晰居中，高级感配色，柔和光影，留白构图，商业级质感，4K 高清。', '[Sample prompt, to be replaced] 商品详情页, centered subject, premium color palette, soft lighting, negative space, commercial quality, 4K.', '比例 3:4 / 风格：写实高级 / 质量：高', '先替换主体与品牌色，再微调光影关键词；生成后挑选构图最干净的一张精修。', 157, 53, '2026-12-25', 1798156800000, 1798156800000),
  (3, 'poster', '海报设计示例模板 · 高转化版', '可灵', 30, '', '🎨', '#ec4899', '【示例提示词，待替换】海报设计：主体清晰居中，高级感配色，柔和光影，留白构图，商业级质感，4K 高清。', '[Sample prompt, to be replaced] 海报设计, centered subject, premium color palette, soft lighting, negative space, commercial quality, 4K.', '比例 3:4 / 风格：写实高级 / 质量：高', '先替换主体与品牌色，再微调光影关键词；生成后挑选构图最干净的一张精修。', 194, 66, '2026-12-25', 1798156800000, 1798156800000),
  (4, 'packaging', '产品包装示例模板 · 高转化版', 'DALL·E', 40, '', '📦', '#8b5cf6', '【示例提示词，待替换】产品包装：主体清晰居中，高级感配色，柔和光影，留白构图，商业级质感，4K 高清。', '[Sample prompt, to be replaced] 产品包装, centered subject, premium color palette, soft lighting, negative space, commercial quality, 4K.', '比例 3:4 / 风格：写实高级 / 质量：高', '先替换主体与品牌色，再微调光影关键词；生成后挑选构图最干净的一张精修。', 231, 79, '2026-12-25', 1798156800000, 1798156800000),
  (5, 'logo', 'Logo 与品牌示例模板 · 高转化版', '即梦', 50, '', '◆', '#111827', '【示例提示词，待替换】Logo 与品牌：主体清晰居中，高级感配色，柔和光影，留白构图，商业级质感，4K 高清。', '[Sample prompt, to be replaced] Logo 与品牌, centered subject, premium color palette, soft lighting, negative space, commercial quality, 4K.', '比例 3:4 / 风格：写实高级 / 质量：高', '先替换主体与品牌色，再微调光影关键词；生成后挑选构图最干净的一张精修。', 268, 92, '2026-12-25', 1798156800000, 1798156800000),
  (6, 'social', '社交媒体图示例模板 · 高转化版', 'Midjourney', 10, '', '📱', '#ef4444', '【示例提示词，待替换】社交媒体图：主体清晰居中，高级感配色，柔和光影，留白构图，商业级质感，4K 高清。', '[Sample prompt, to be replaced] 社交媒体图, centered subject, premium color palette, soft lighting, negative space, commercial quality, 4K.', '比例 3:4 / 风格：写实高级 / 质量：高', '先替换主体与品牌色，再微调光影关键词；生成后挑选构图最干净的一张精修。', 305, 105, '2026-12-25', 1798156800000, 1798156800000),
  (7, 'portrait', '人像写真示例模板 · 高转化版', '可灵', 20, '', '📸', '#f97316', '【示例提示词，待替换】人像写真：主体清晰居中，高级感配色，柔和光影，留白构图，商业级质感，4K 高清。', '[Sample prompt, to be replaced] 人像写真, centered subject, premium color palette, soft lighting, negative space, commercial quality, 4K.', '比例 3:4 / 风格：写实高级 / 质量：高', '先替换主体与品牌色，再微调光影关键词；生成后挑选构图最干净的一张精修。', 342, 118, '2026-12-25', 1798156800000, 1798156800000),
  (8, 'interior', '室内空间示例模板 · 高转化版', 'DALL·E', 30, '', '🛋️', '#10b981', '【示例提示词，待替换】室内空间：主体清晰居中，高级感配色，柔和光影，留白构图，商业级质感，4K 高清。', '[Sample prompt, to be replaced] 室内空间, centered subject, premium color palette, soft lighting, negative space, commercial quality, 4K.', '比例 3:4 / 风格：写实高级 / 质量：高', '先替换主体与品牌色，再微调光影关键词；生成后挑选构图最干净的一张精修。', 379, 131, '2026-12-25', 1798156800000, 1798156800000),
  (9, 'fashion', '服装穿搭示例模板 · 高转化版', '即梦', 40, '', '👗', '#d946ef', '【示例提示词，待替换】服装穿搭：主体清晰居中，高级感配色，柔和光影，留白构图，商业级质感，4K 高清。', '[Sample prompt, to be replaced] 服装穿搭, centered subject, premium color palette, soft lighting, negative space, commercial quality, 4K.', '比例 3:4 / 风格：写实高级 / 质量：高', '先替换主体与品牌色，再微调光影关键词；生成后挑选构图最干净的一张精修。', 416, 144, '2026-12-25', 1798156800000, 1798156800000),
  (10, 'food', '食品摄影示例模板 · 高转化版', 'Midjourney', 50, '', '🍜', '#eab308', '【示例提示词，待替换】食品摄影：主体清晰居中，高级感配色，柔和光影，留白构图，商业级质感，4K 高清。', '[Sample prompt, to be replaced] 食品摄影, centered subject, premium color palette, soft lighting, negative space, commercial quality, 4K.', '比例 3:4 / 风格：写实高级 / 质量：高', '先替换主体与品牌色，再微调光影关键词；生成后挑选构图最干净的一张精修。', 453, 157, '2026-12-25', 1798156800000, 1798156800000),
  (11, 'illustration', '插画风格示例模板 · 高转化版', '可灵', 10, '', '✏️', '#3b82f6', '【示例提示词，待替换】插画风格：主体清晰居中，高级感配色，柔和光影，留白构图，商业级质感，4K 高清。', '[Sample prompt, to be replaced] 插画风格, centered subject, premium color palette, soft lighting, negative space, commercial quality, 4K.', '比例 3:4 / 风格：写实高级 / 质量：高', '先替换主体与品牌色，再微调光影关键词；生成后挑选构图最干净的一张精修。', 490, 170, '2026-12-25', 1798156800000, 1798156800000),
  (12, 'video', '视频封面与分镜示例模板 · 高转化版', 'DALL·E', 20, '', '🎬', '#6366f1', '【示例提示词，待替换】视频封面与分镜：主体清晰居中，高级感配色，柔和光影，留白构图，商业级质感，4K 高清。', '[Sample prompt, to be replaced] 视频封面与分镜, centered subject, premium color palette, soft lighting, negative space, commercial quality, 4K.', '比例 3:4 / 风格：写实高级 / 质量：高', '先替换主体与品牌色，再微调光影关键词；生成后挑选构图最干净的一张精修。', 527, 183, '2026-12-25', 1798156800000, 1798156800000);
