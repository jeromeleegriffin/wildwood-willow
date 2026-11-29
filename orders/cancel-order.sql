CREATE TABLE IF NOT EXISTS cancelled_order_ids (id TEXT PRIMARY KEY);
CREATE TRIGGER IF NOT EXISTS prevent_cancelled_order_replay BEFORE INSERT ON orders
WHEN EXISTS (SELECT 1 FROM cancelled_order_ids WHERE id=NEW.id)
BEGIN SELECT RAISE(ABORT,'Order was cancelled'); END;
