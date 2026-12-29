-- 一人付（opcpay）接入：订单支付渠道字段 + 积分核销幂等记录
ALTER TABLE orders ADD COLUMN provider TEXT NOT NULL DEFAULT 'alipay';
ALTER TABLE orders ADD COLUMN channel TEXT NOT NULL DEFAULT '';
ALTER TABLE orders ADD COLUMN sku_id TEXT NOT NULL DEFAULT '';
ALTER TABLE orders ADD COLUMN purchase_url TEXT NOT NULL DEFAULT '';
ALTER TABLE orders ADD COLUMN purchase_qr TEXT NOT NULL DEFAULT '';
ALTER TABLE orders ADD COLUMN purchase_status TEXT NOT NULL DEFAULT '';
ALTER TABLE orders ADD COLUMN tx_status TEXT NOT NULL DEFAULT '';
ALTER TABLE orders ADD COLUMN tx_checked_at TEXT NOT NULL DEFAULT '';
ALTER TABLE orders ADD COLUMN tx_fetched_at INTEGER NOT NULL DEFAULT 0;
ALTER TABLE orders ADD COLUMN updated_at INTEGER NOT NULL DEFAULT 0;

-- 每次积分核销意图先落库再调用 opcpay /consume：编号在写请求前持久化，
-- 超时/未知/重启后按原编号查询或恢复同一请求，不换号重扣；交付（解锁 + 扣站内积分）与回执同批提交
CREATE TABLE opcpay_consumptions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  idempotency_key TEXT NOT NULL UNIQUE,
  user_id INTEGER NOT NULL,
  action TEXT NOT NULL DEFAULT 'unlock',
  template_id INTEGER NOT NULL DEFAULT 0,
  amount INTEGER NOT NULL,
  local_points INTEGER NOT NULL DEFAULT 0,
  total_price INTEGER NOT NULL DEFAULT 0,
  reason TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending',
  confirmed INTEGER NOT NULL DEFAULT 0,
  consume_order_id TEXT NOT NULL DEFAULT '',
  remaining_after INTEGER,
  quota_unit TEXT NOT NULL DEFAULT 'POINT',
  delivery_status TEXT NOT NULL DEFAULT 'pending',
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
CREATE INDEX idx_opcpay_consumptions_user ON opcpay_consumptions(user_id, template_id, id);
CREATE INDEX idx_opcpay_consumptions_status ON opcpay_consumptions(status, updated_at);
-- 同一用户对同一模板同时只允许一个进行中的核销意图，避免并发点击产生多个编号造成重复扣减
CREATE UNIQUE INDEX idx_opcpay_consumptions_active ON opcpay_consumptions(user_id, action, template_id)
  WHERE status IN ('pending', 'unknown');
