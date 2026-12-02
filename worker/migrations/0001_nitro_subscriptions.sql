CREATE TABLE nitro_subscriptions (
  firebase_uid TEXT PRIMARY KEY NOT NULL,
  stripe_customer_id TEXT UNIQUE,
  stripe_subscription_id TEXT UNIQUE,
  plan TEXT CHECK (plan IN ('perqui', 'deluxe', 'kaitoune')),
  status TEXT,
  current_period_end INTEGER,
  updated_at INTEGER NOT NULL
);
