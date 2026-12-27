-- 替换器「我的产品」：登录用户的提示词替换产品档案，换设备登录后自动同步
CREATE TABLE product_profiles (
  id TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL,
  name TEXT NOT NULL DEFAULT '',
  fields TEXT NOT NULL DEFAULT '{}',
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
CREATE INDEX idx_product_profiles_user ON product_profiles(user_id, created_at);
