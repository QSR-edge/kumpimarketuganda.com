-- Kumpi Market Uganda — D1 Migration: Ambassador & Referral Program
-- Migration ID: 0002_ambassador_program
-- Backward-compatible: creates only new modular tables and indices without modifying existing tables

CREATE TABLE IF NOT EXISTS ambassador_referrals (
  id TEXT PRIMARY KEY,
  referrer_id TEXT NOT NULL,
  referred_user_id TEXT NOT NULL UNIQUE,
  referred_user_name TEXT DEFAULT '',
  referred_user_email TEXT DEFAULT '',
  referred_user_phone TEXT DEFAULT '',
  joined_at TEXT NOT NULL,
  raw_json TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_ambassador_referrals_referrer ON ambassador_referrals(referrer_id);
CREATE INDEX IF NOT EXISTS idx_ambassador_referrals_referred ON ambassador_referrals(referred_user_id);

CREATE TABLE IF NOT EXISTS ambassador_commissions (
  id TEXT PRIMARY KEY,
  referrer_id TEXT NOT NULL,
  referred_user_id TEXT NOT NULL,
  referred_user_name TEXT DEFAULT '',
  payment_id TEXT NOT NULL UNIQUE,
  package_id TEXT DEFAULT '',
  package_name TEXT DEFAULT '',
  package_fee_ugx REAL NOT NULL DEFAULT 0,
  commission_percent REAL NOT NULL DEFAULT 5,
  commission_ugx REAL NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'approved',
  created_at TEXT NOT NULL,
  raw_json TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_ambassador_commissions_referrer ON ambassador_commissions(referrer_id);
CREATE INDEX IF NOT EXISTS idx_ambassador_commissions_payment ON ambassador_commissions(payment_id);
CREATE INDEX IF NOT EXISTS idx_ambassador_commissions_status ON ambassador_commissions(status);

CREATE TABLE IF NOT EXISTS ambassador_withdrawals (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  user_name TEXT DEFAULT '',
  user_phone TEXT NOT NULL,
  network TEXT NOT NULL DEFAULT 'mtn_momo',
  amount_ugx REAL NOT NULL DEFAULT 0,
  fee_ugx REAL NOT NULL DEFAULT 0,
  net_amount_ugx REAL NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'pending',
  transaction_ref TEXT DEFAULT '',
  jjuma_reference TEXT DEFAULT '',
  admin_note TEXT DEFAULT '',
  requested_at TEXT NOT NULL,
  processed_at TEXT DEFAULT '',
  raw_json TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_ambassador_withdrawals_user ON ambassador_withdrawals(user_id);
CREATE INDEX IF NOT EXISTS idx_ambassador_withdrawals_status ON ambassador_withdrawals(status);

CREATE TABLE IF NOT EXISTS ambassador_audit_logs (
  id TEXT PRIMARY KEY,
  actor_id TEXT NOT NULL,
  actor_name TEXT NOT NULL,
  action TEXT NOT NULL,
  target_type TEXT NOT NULL,
  target_id TEXT NOT NULL,
  details TEXT DEFAULT '',
  timestamp TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_ambassador_audit_actor ON ambassador_audit_logs(actor_id);
CREATE INDEX IF NOT EXISTS idx_ambassador_audit_target ON ambassador_audit_logs(target_id);

CREATE TABLE IF NOT EXISTS webhook_events (
  event_id TEXT PRIMARY KEY,
  event_name TEXT DEFAULT '',
  received_at TEXT DEFAULT ''
);
