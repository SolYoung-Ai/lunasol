-- 一人付购买入口的有效期（purchase.expire_time），用于付款页展示
ALTER TABLE orders ADD COLUMN purchase_expire TEXT NOT NULL DEFAULT '';
