-- 模板标签：逗号分隔文本，前台/后台解析为数组做标签检索
ALTER TABLE templates ADD COLUMN tags TEXT NOT NULL DEFAULT '';

-- 为现有示例模板补充默认标签，便于标签筛选开箱可用（后台可随时修改）
UPDATE templates SET tags = CASE cat
  WHEN 'ecommerce' THEN '电商,主图,高转化,产品展示'
  WHEN 'detail' THEN '详情页,长图,卖点,电商'
  WHEN 'poster' THEN '海报,促销,版式,视觉冲击'
  WHEN 'packaging' THEN '包装,产品,质感,品牌'
  WHEN 'logo' THEN 'Logo,品牌,标志,极简'
  WHEN 'social' THEN '社媒,封面,种草,小红书'
  WHEN 'portrait' THEN '人像,写真,光影,氛围感'
  WHEN 'interior' THEN '室内,空间,家装,效果图'
  WHEN 'fashion' THEN '服装,穿搭,电商,模特'
  WHEN 'food' THEN '食品,美食,摄影,食欲'
  WHEN 'illustration' THEN '插画,国潮,手绘,风格'
  WHEN 'video' THEN '视频,封面,分镜,构图'
  ELSE ''
END WHERE tags = '';
