-- 共创：登录用户提交模板 → 管理员审核 → 通过后发放 50–100 积分
CREATE TABLE creator_submissions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL,
  title TEXT NOT NULL DEFAULT '',
  cat TEXT NOT NULL DEFAULT '',
  ratio TEXT NOT NULL DEFAULT '',
  tags TEXT NOT NULL DEFAULT '[]',
  note TEXT NOT NULL DEFAULT '',
  items TEXT NOT NULL DEFAULT '[]',
  status TEXT NOT NULL DEFAULT 'pending',
  reject_reason TEXT NOT NULL DEFAULT '',
  points_awarded INTEGER NOT NULL DEFAULT 0,
  reviewed_by TEXT NOT NULL DEFAULT '',
  reviewed_at INTEGER,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
CREATE INDEX idx_creator_submissions_user ON creator_submissions(user_id, created_at);
CREATE INDEX idx_creator_submissions_status ON creator_submissions(status, created_at);
