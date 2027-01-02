-- 模板效果对比示例（首页「换成你的产品，真的能出图」区块）：
-- JSON 数组 [{ before: 原图 URL, after: 出图 URL, label: 可选说明 }]，最多 4 组；
-- 后台模板编辑可录入，首页读取前 3 个模板的示例展示。
ALTER TABLE templates ADD COLUMN effect TEXT NOT NULL DEFAULT '[]';
