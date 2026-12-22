ALTER TABLE subscriptions ADD COLUMN renewal_anchor_day INTEGER CHECK(renewal_anchor_day BETWEEN 1 AND 31);
UPDATE subscriptions SET renewal_anchor_day=extract(day from next_renewal_date);
CREATE TABLE activity_logs(id UUID PRIMARY KEY DEFAULT gen_random_uuid(),user_id UUID NOT NULL REFERENCES users ON DELETE CASCADE,action TEXT NOT NULL,entity_type TEXT NOT NULL,entity_id UUID,description TEXT NOT NULL,created_at TIMESTAMPTZ DEFAULT now());
CREATE INDEX activity_owner_date ON activity_logs(user_id,created_at DESC);
CREATE FUNCTION subscription_activity() RETURNS TRIGGER AS $$ BEGIN
IF TG_OP='INSERT' THEN INSERT INTO activity_logs(user_id,action,entity_type,entity_id,description)VALUES(NEW.user_id,'Added','Subscription',NEW.id,NEW.name);RETURN NEW;
ELSIF TG_OP='UPDATE' THEN INSERT INTO activity_logs(user_id,action,entity_type,entity_id,description)VALUES(NEW.user_id,CASE WHEN NEW.last_used_date IS DISTINCT FROM OLD.last_used_date THEN 'Recorded usage' WHEN NEW.status IS DISTINCT FROM OLD.status THEN NEW.status ELSE 'Updated' END,'Subscription',NEW.id,NEW.name);RETURN NEW;
END IF;RETURN NULL;END;$$ LANGUAGE plpgsql;
CREATE TRIGGER subscription_activity_trigger AFTER INSERT OR UPDATE ON subscriptions FOR EACH ROW EXECUTE FUNCTION subscription_activity();
CREATE TABLE notification_events(user_id UUID REFERENCES users ON DELETE CASCADE,event_key TEXT NOT NULL,PRIMARY KEY(user_id,event_key));
