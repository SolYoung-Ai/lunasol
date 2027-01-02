-- 替换器「历史记录」：登录用户每次 AI 精准替换成功后保存一份，按账号云端同步，换设备也能看到
CREATE TABLE replacer_history (
  id TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL,
  product_name TEXT NOT NULL DEFAULT '',
  input_prompt TEXT NOT NULL DEFAULT '',
  output_prompt TEXT NOT NULL DEFAULT '',
  changes TEXT NOT NULL DEFAULT '[]',
  created_at INTEGER NOT NULL
);
CREATE INDEX idx_replacer_history_user ON replacer_history(user_id, created_at);
