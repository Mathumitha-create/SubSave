ALTER TABLE users ADD COLUMN email_reminders BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE subscriptions ADD COLUMN review_after DATE;
ALTER TABLE reminder_delivery_logs ADD COLUMN delivery_status TEXT NOT NULL DEFAULT 'sent';
ALTER TABLE reminder_delivery_logs ADD COLUMN sent_at TIMESTAMPTZ DEFAULT now();
CREATE TABLE budget_history(id UUID PRIMARY KEY,user_id UUID NOT NULL REFERENCES users ON DELETE CASCADE,monthly_limit NUMERIC(14,2) NOT NULL CHECK(monthly_limit>=0),recorded_at TIMESTAMPTZ DEFAULT now());
