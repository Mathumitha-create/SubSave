ALTER TABLE savings_history ALTER COLUMN subscription_id DROP NOT NULL;
ALTER TABLE savings_history DROP CONSTRAINT savings_history_subscription_id_fkey;
ALTER TABLE savings_history ADD CONSTRAINT savings_history_subscription_id_fkey FOREIGN KEY(subscription_id) REFERENCES subscriptions(id) ON DELETE SET NULL;
CREATE INDEX usage_subscription_date ON usage_logs(subscription_id,usage_date);
CREATE INDEX payments_owner_date ON payment_history(user_id,payment_date);
CREATE INDEX notifications_owner_read ON notifications(user_id,is_read);
CREATE INDEX sessions_expiry ON sessions(expires_at);
-- Existing development sessions predate hashed refresh-token storage.
DELETE FROM sessions;
