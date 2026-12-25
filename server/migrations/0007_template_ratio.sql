-- 模板封面比例：不再全站统一 3:4，按分类给出默认推荐，也允许后台自选任意比例
ALTER TABLE templates ADD COLUMN ratio TEXT NOT NULL DEFAULT '';

-- 已有模板按分类推荐比例补齐（电商主图 / 产品包装 / Logo / 产品精修用 1:1，海报 / 详情页 / 社媒用 3:4）
UPDATE templates SET ratio = CASE cat
  WHEN 'ecommerce' THEN '1:1'
  WHEN 'detail' THEN '3:4'
  WHEN 'poster' THEN '3:4'
  WHEN 'packaging' THEN '1:1'
  WHEN 'logo' THEN '1:1'
  WHEN 'social' THEN '3:4'
  WHEN 'retouch' THEN '1:1'
  ELSE ''
END
WHERE ratio = '';
