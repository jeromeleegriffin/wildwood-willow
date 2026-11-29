CREATE TABLE IF NOT EXISTS orders (id TEXT PRIMARY KEY, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, status TEXT NOT NULL DEFAULT 'awaiting_payment' CHECK(status IN ('awaiting_payment','payment_confirmed','shipped','completed','cancelled')), customer_name TEXT NOT NULL, email TEXT NOT NULL, phone TEXT, shipping_address TEXT NOT NULL, items_json TEXT NOT NULL, subtotal_cents INTEGER NOT NULL CHECK(subtotal_cents>=0), discount_cents INTEGER NOT NULL CHECK(discount_cents>=0), shipping_cents INTEGER NOT NULL CHECK(shipping_cents>=0), total_cents INTEGER NOT NULL CHECK(total_cents>=0), coupon TEXT, payment_method TEXT NOT NULL CHECK(payment_method IN ('venmo','cashapp')), updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, first_viewed_at TEXT, is_test INTEGER NOT NULL DEFAULT 0 CHECK(is_test IN (0,1)), tracking_number TEXT, tax_cents INTEGER NOT NULL DEFAULT 0 CHECK(tax_cents>=0), fulfillment TEXT NOT NULL DEFAULT 'shipping' CHECK(fulfillment IN ('shipping','pickup')));
CREATE INDEX IF NOT EXISTS orders_status_date ON orders(status,created_at);
CREATE TABLE IF NOT EXISTS order_events (id INTEGER PRIMARY KEY AUTOINCREMENT, order_id TEXT NOT NULL REFERENCES orders(id), status TEXT NOT NULL, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);

CREATE INDEX IF NOT EXISTS orders_unread ON orders(first_viewed_at,created_at);

CREATE INDEX IF NOT EXISTS orders_test_unread ON orders(is_test,first_viewed_at,created_at);

CREATE TABLE IF NOT EXISTS cancelled_order_ids (id TEXT PRIMARY KEY);
CREATE TRIGGER IF NOT EXISTS prevent_cancelled_order_replay BEFORE INSERT ON orders
WHEN EXISTS (SELECT 1 FROM cancelled_order_ids WHERE id=NEW.id)
BEGIN SELECT RAISE(ABORT,'Order was cancelled'); END;
