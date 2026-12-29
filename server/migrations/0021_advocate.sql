-- 共创计划（Advocate Program）：推广者资料、邀请关系、佣金明细、按月结算单
-- 等级：L1 Explorer 30% / L2 KOC 40%（有效成交 ≥10）/ L3 KOL 50%（有效成交 ≥30），只升不降
-- 有效成交用户：通过邀请码注册且产生至少一笔已支付订单（退款不计）
CREATE TABLE IF NOT EXISTS advocate_profiles (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL UNIQUE,
  code TEXT NOT NULL UNIQUE,
  level INTEGER NOT NULL DEFAULT 1,
  status TEXT NOT NULL DEFAULT 'active', -- active 正常 / frozen 冻结佣金 / revoked 取消资格
  real_name TEXT NOT NULL DEFAULT '',
  contact_email TEXT NOT NULL DEFAULT '',
  contact_phone TEXT NOT NULL DEFAULT '',
  contact_wechat TEXT NOT NULL DEFAULT '',
  channel TEXT NOT NULL DEFAULT '',
  alipay_account TEXT NOT NULL DEFAULT '',
  alipay_name TEXT NOT NULL DEFAULT '',
  alipay_qr TEXT NOT NULL DEFAULT '',
  admin_note TEXT NOT NULL DEFAULT '',
  joined_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_advocate_profiles_status ON advocate_profiles(status);

-- 邀请绑定：被邀请用户唯一，注册后永久归属；inviter_id 指向 advocate_profiles.id
CREATE TABLE IF NOT EXISTS advocate_referrals (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  inviter_id INTEGER NOT NULL,
  invited_user_id INTEGER NOT NULL UNIQUE,
  code TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_advocate_referrals_inviter ON advocate_referrals(inviter_id, created_at);

-- 佣金明细：order 为订单佣金；clawback 为已结算订单退款后的负向扣回（在下期结算冲抵）
CREATE TABLE IF NOT EXISTS advocate_commissions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  inviter_id INTEGER NOT NULL,
  buyer_id INTEGER NOT NULL,
  order_id TEXT,
  kind TEXT NOT NULL DEFAULT 'order',
  order_name TEXT NOT NULL DEFAULT '',
  order_amount INTEGER NOT NULL DEFAULT 0, -- 订单实付金额（分）
  rate INTEGER NOT NULL DEFAULT 0, -- 结算时分享者等级对应的百分比 30/40/50
  amount INTEGER NOT NULL DEFAULT 0, -- 佣金金额（分），clawback 为负
  status TEXT NOT NULL DEFAULT 'pending', -- pending 待结算 / settled 已结算 / void 已作废（退款）
  settlement_id INTEGER,
  note TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL,
  settled_at INTEGER,
  updated_at INTEGER NOT NULL DEFAULT 0
);
-- 同一订单只记一次返佣；clawback 的 order_id 为空，不受此约束
CREATE UNIQUE INDEX IF NOT EXISTS idx_advocate_commissions_order ON advocate_commissions(order_id)
  WHERE order_id IS NOT NULL AND kind = 'order';
CREATE INDEX IF NOT EXISTS idx_advocate_commissions_inviter ON advocate_commissions(inviter_id, status, created_at);

-- 按月结算单：每月月底结算上月佣金（按北京时间自然月归属），打款后标记已打款
CREATE TABLE IF NOT EXISTS advocate_settlements (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  inviter_id INTEGER NOT NULL,
  month TEXT NOT NULL, -- YYYY-MM
  amount INTEGER NOT NULL DEFAULT 0, -- 分
  order_count INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'pending', -- pending 待打款 / paid 已打款
  paid_at INTEGER,
  note TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL,
  UNIQUE (inviter_id, month)
);
CREATE INDEX IF NOT EXISTS idx_advocate_settlements_month ON advocate_settlements(month, status);
