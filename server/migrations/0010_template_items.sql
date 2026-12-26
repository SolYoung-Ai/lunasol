-- 模板改为「提示词组」：一个模板可包含多张图片，每张图对应一条提示词（template_items）
-- 同时放开模板积分的固定区间限制，改为后台按组自由定价

-- 1) 重建 templates 表，去掉 points BETWEEN 10 AND 50 的固定价格约束（数据完整保留）
CREATE TABLE templates_new (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  cat TEXT NOT NULL,
  title TEXT NOT NULL,
  tool TEXT NOT NULL DEFAULT '',
  points INTEGER NOT NULL DEFAULT 20 CHECK (points >= 0),
  cover TEXT NOT NULL DEFAULT '',
  icon TEXT NOT NULL DEFAULT '',
  color TEXT NOT NULL DEFAULT '#111827',
  prompt_zh TEXT NOT NULL DEFAULT '',
  prompt_en TEXT NOT NULL DEFAULT '',
  params TEXT NOT NULL DEFAULT '',
  tips TEXT NOT NULL DEFAULT '',
  unlocks INTEGER NOT NULL DEFAULT 0,
  favs INTEGER NOT NULL DEFAULT 0,
  created TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  tags TEXT NOT NULL DEFAULT '',
  ratio TEXT NOT NULL DEFAULT ''
);
INSERT INTO templates_new (
  id, cat, title, tool, points, cover, icon, color, prompt_zh, prompt_en, params, tips,
  unlocks, favs, created, created_at, updated_at, tags, ratio
)
SELECT
  id, cat, title, tool, points, cover, icon, color, prompt_zh, prompt_en, params, tips,
  unlocks, favs, created, created_at, updated_at, tags, ratio
FROM templates;
DROP TABLE templates;
ALTER TABLE templates_new RENAME TO templates;
CREATE INDEX idx_templates_cat ON templates(cat);

-- 2) 提示词条目：一张图 + 对应提示词（中英文、参数建议、使用技巧），按 sort_order 排序
CREATE TABLE template_items (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  template_id INTEGER NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0,
  title TEXT NOT NULL DEFAULT '',
  image TEXT NOT NULL DEFAULT '',
  prompt_zh TEXT NOT NULL DEFAULT '',
  prompt_en TEXT NOT NULL DEFAULT '',
  params TEXT NOT NULL DEFAULT '',
  tips TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
CREATE INDEX idx_template_items_tpl ON template_items(template_id, sort_order, id);

-- 3) 存量模板（原来一条模板对应一条提示词）迁移为「含 1 个条目」的模板组
INSERT INTO template_items (template_id, sort_order, title, image, prompt_zh, prompt_en, params, tips, created_at, updated_at)
SELECT id, 0, '', cover, prompt_zh, prompt_en, params, tips, created_at, updated_at FROM templates;
