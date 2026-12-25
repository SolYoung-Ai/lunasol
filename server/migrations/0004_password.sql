-- 邮箱密码登录：用户密码哈希 + 密码尝试限流记录
ALTER TABLE users ADD COLUMN password_hash TEXT NOT NULL DEFAULT '';

CREATE TABLE auth_attempts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  email TEXT NOT NULL,
  ip TEXT NOT NULL DEFAULT '',
  kind TEXT NOT NULL DEFAULT 'password',
  ok INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL
);
CREATE INDEX idx_auth_attempts_email ON auth_attempts(email, kind, created_at);
CREATE INDEX idx_auth_attempts_ip ON auth_attempts(ip, kind, created_at);
