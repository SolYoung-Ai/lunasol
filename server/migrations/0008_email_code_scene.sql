-- 邮箱验证码绑定使用场景（login：登录/注册；password：设置/重置密码），防止登录验证码被拿去重置密码
ALTER TABLE email_codes ADD COLUMN scene TEXT NOT NULL DEFAULT 'login';
CREATE INDEX idx_email_codes_scene ON email_codes(email, scene, created_at);
