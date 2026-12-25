-- 新增「产品精修」分类，排在现有分类末尾
INSERT INTO categories (id, name, icon, color, sort_order)
SELECT 'retouch', '产品精修', '✨', '#10b981', COALESCE(MAX(sort_order), 0) + 1
FROM categories
WHERE NOT EXISTS (SELECT 1 FROM categories WHERE id = 'retouch');
