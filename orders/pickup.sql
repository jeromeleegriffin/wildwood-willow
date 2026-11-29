ALTER TABLE orders ADD COLUMN fulfillment TEXT NOT NULL DEFAULT 'shipping' CHECK(fulfillment IN ('shipping','pickup'));
