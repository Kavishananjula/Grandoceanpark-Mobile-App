-- ═══════════════════════════════════════════════════
-- 1. SUPER ADMINS
-- ═══════════════════════════════════════════════════
CREATE TABLE super_admins (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR(100) NOT NULL,
  email VARCHAR(100) UNIQUE NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  role VARCHAR(20) DEFAULT 'super_admin',
  is_active BOOLEAN DEFAULT true,
  last_login TIMESTAMP,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

-- ═══════════════════════════════════════════════════
-- 2. RESTAURANTS
-- ═══════════════════════════════════════════════════
CREATE TABLE restaurants (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR(100) NOT NULL,
  slug VARCHAR(100) UNIQUE NOT NULL,
  description TEXT,
  logo VARCHAR(255),
  cover_image VARCHAR(255),
  phone VARCHAR(15) NOT NULL,
  email VARCHAR(100),
  address TEXT NOT NULL,
  city VARCHAR(100),
  latitude DECIMAL(10,8),
  longitude DECIMAL(11,8),
  opening_time TIME DEFAULT '08:00',
  closing_time TIME DEFAULT '22:00',
  is_open BOOLEAN DEFAULT true,
  is_active BOOLEAN DEFAULT true,
  
  -- Commission & Financials
  commission_rate DECIMAL(5,2) DEFAULT 10.00, -- percentage
  service_charge_percent DECIMAL(5,2) DEFAULT 5.00,
  delivery_fee DECIMAL(10,2) DEFAULT 150.00,
  min_order_amount DECIMAL(10,2) DEFAULT 0,
  
  -- Stats
  rating DECIMAL(2,1) DEFAULT 0,
  total_reviews INTEGER DEFAULT 0,
  total_orders INTEGER DEFAULT 0,
  
  -- Auto-credentials (stored temporarily)
  admin_username VARCHAR(100),
  admin_temp_password VARCHAR(100),
  credentials_sent BOOLEAN DEFAULT false,
  
  created_by UUID REFERENCES super_admins(id),
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

-- ═══════════════════════════════════════════════════
-- 3. RESTAURANT ADMINS
-- ═══════════════════════════════════════════════════
CREATE TABLE restaurant_admins (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id UUID NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
  name VARCHAR(100) NOT NULL,
  email VARCHAR(100) UNIQUE NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  phone VARCHAR(15),
  role VARCHAR(20) DEFAULT 'owner', -- owner, manager, staff
  is_active BOOLEAN DEFAULT true,
  last_login TIMESTAMP,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

-- ═══════════════════════════════════════════════════
-- 4. CUSTOMERS (Mobile App Users)
-- ═══════════════════════════════════════════════════
CREATE TABLE customers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR(100) NOT NULL,
  phone VARCHAR(15) UNIQUE NOT NULL,
  email VARCHAR(100),
  profile_image VARCHAR(255),
  otp_code VARCHAR(6),
  otp_expires_at TIMESTAMP,
  is_verified BOOLEAN DEFAULT false,
  is_active BOOLEAN DEFAULT true,
  fcm_token VARCHAR(255),
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

-- ═══════════════════════════════════════════════════
-- 5. CATEGORIES
-- ═══════════════════════════════════════════════════
CREATE TABLE categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id UUID NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
  name VARCHAR(100) NOT NULL,
  slug VARCHAR(100) NOT NULL,
  description TEXT,
  image VARCHAR(255),
  icon VARCHAR(50),
  emoji VARCHAR(10),
  sort_order INTEGER DEFAULT 0,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW(),
  UNIQUE(restaurant_id, slug)
);

-- ═══════════════════════════════════════════════════
-- 6. DISHES (Menu Items)
-- ═══════════════════════════════════════════════════
CREATE TABLE dishes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id UUID NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
  category_id UUID NOT NULL REFERENCES categories(id) ON DELETE CASCADE,
  name VARCHAR(200) NOT NULL,
  slug VARCHAR(200) NOT NULL,
  description TEXT,
  image VARCHAR(255),
  emoji VARCHAR(10),
  
  -- Pricing
  price DECIMAL(10,2) NOT NULL,
  half_price DECIMAL(10,2),
  is_half_available BOOLEAN DEFAULT false,
  
  -- Attributes
  is_veg BOOLEAN DEFAULT false,
  is_spicy BOOLEAN DEFAULT false,
  spicy_level INTEGER DEFAULT 0,
  prep_time_mins INTEGER DEFAULT 15,
  calories INTEGER,
  
  -- Stats & Status
  rating DECIMAL(2,1) DEFAULT 0,
  total_reviews INTEGER DEFAULT 0,
  total_orders INTEGER DEFAULT 0,
  is_popular BOOLEAN DEFAULT false,
  is_featured BOOLEAN DEFAULT false,
  is_available BOOLEAN DEFAULT true,
  is_active BOOLEAN DEFAULT true,
  sort_order INTEGER DEFAULT 0,
  
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW(),
  UNIQUE(restaurant_id, slug)
);

-- ═══════════════════════════════════════════════════
-- 7. DISH ADDONS
-- ═══════════════════════════════════════════════════
CREATE TABLE dish_addons (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  dish_id UUID NOT NULL REFERENCES dishes(id) ON DELETE CASCADE,
  name VARCHAR(100) NOT NULL,
  price DECIMAL(10,2) NOT NULL,
  is_available BOOLEAN DEFAULT true,
  sort_order INTEGER DEFAULT 0,
  created_at TIMESTAMP DEFAULT NOW()
);

-- ═══════════════════════════════════════════════════
-- 8. TABLES (Dine-In)
-- ═══════════════════════════════════════════════════
CREATE TABLE restaurant_tables (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id UUID NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
  table_number INTEGER NOT NULL,
  qr_code VARCHAR(255) UNIQUE NOT NULL,
  qr_code_url VARCHAR(500),
  capacity INTEGER DEFAULT 4,
  floor VARCHAR(50),
  status VARCHAR(20) DEFAULT 'available',
  -- available | occupied | reserved | maintenance
  current_session_id UUID,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW(),
  UNIQUE(restaurant_id, table_number)
);

-- ═══════════════════════════════════════════════════
-- 9. TABLE SESSIONS (Dine-In Sessions)
-- ═══════════════════════════════════════════════════
CREATE TABLE table_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id UUID NOT NULL REFERENCES restaurants(id),
  table_id UUID NOT NULL REFERENCES restaurant_tables(id),
  table_number INTEGER NOT NULL,
  customer_id UUID REFERENCES customers(id),
  customer_name VARCHAR(100),
  pax_count INTEGER DEFAULT 1,
  started_at TIMESTAMP DEFAULT NOW(),
  ended_at TIMESTAMP,
  status VARCHAR(20) DEFAULT 'active',
  -- active | bill_requested | closed
  total_amount DECIMAL(10,2) DEFAULT 0,
  notes TEXT,
  created_at TIMESTAMP DEFAULT NOW()
);

-- ═══════════════════════════════════════════════════
-- 10. ORDERS
-- ═══════════════════════════════════════════════════
CREATE TABLE orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_number VARCHAR(20) UNIQUE NOT NULL,
  restaurant_id UUID NOT NULL REFERENCES restaurants(id),
  customer_id UUID REFERENCES customers(id),
  session_id UUID REFERENCES table_sessions(id),
  
  -- Order type
  order_type VARCHAR(20) NOT NULL,
  -- delivery | takeaway | dine_in | pos_dine_in | pos_takeaway
  
  -- Status
  status VARCHAR(30) DEFAULT 'pending',
  -- pending | accepted | preparing | ready
  -- out_for_delivery | delivered | completed
  -- cancelled | rejected
  
  -- Table (dine-in)
  table_id UUID REFERENCES restaurant_tables(id),
  table_number INTEGER,
  
  -- Delivery
  delivery_address TEXT,
  delivery_latitude DECIMAL(10,8),
  delivery_longitude DECIMAL(11,8),
  driver_id UUID,
  
  -- Pricing
  subtotal DECIMAL(10,2) NOT NULL,
  service_charge DECIMAL(10,2) DEFAULT 0,
  delivery_fee DECIMAL(10,2) DEFAULT 0,
  discount_amount DECIMAL(10,2) DEFAULT 0,
  total_amount DECIMAL(10,2) NOT NULL,
  
  -- Commission
  commission_rate DECIMAL(5,2) DEFAULT 0,
  commission_amount DECIMAL(10,2) DEFAULT 0,
  restaurant_earning DECIMAL(10,2) DEFAULT 0,
  
  -- Payment
  payment_method VARCHAR(20) DEFAULT 'cash',
  -- cash | card | online
  payment_status VARCHAR(20) DEFAULT 'pending',
  -- pending | paid | failed | refunded
  
  -- Misc
  promo_code VARCHAR(50),
  customer_note TEXT,
  restaurant_note TEXT,
  
  -- Source
  order_source VARCHAR(20) DEFAULT 'mobile',
  -- mobile | pos | web
  placed_by_admin_id UUID REFERENCES restaurant_admins(id),
  
  -- Timestamps
  estimated_prep_time INTEGER,
  accepted_at TIMESTAMP,
  preparing_at TIMESTAMP,
  ready_at TIMESTAMP,
  delivered_at TIMESTAMP,
  completed_at TIMESTAMP,
  cancelled_at TIMESTAMP,
  cancel_reason TEXT,
  
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

-- ═══════════════════════════════════════════════════
-- 11. ORDER ITEMS
-- ═══════════════════════════════════════════════════
CREATE TABLE order_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  dish_id UUID REFERENCES dishes(id),
  dish_name VARCHAR(200) NOT NULL,
  dish_emoji VARCHAR(10),
  portion_type VARCHAR(10) DEFAULT 'full',
  quantity INTEGER NOT NULL,
  unit_price DECIMAL(10,2) NOT NULL,
  addons_total DECIMAL(10,2) DEFAULT 0,
  line_total DECIMAL(10,2) NOT NULL,
  special_instructions TEXT,
  created_at TIMESTAMP DEFAULT NOW()
);

-- ═══════════════════════════════════════════════════
-- 12. ORDER ITEM ADDONS
-- ═══════════════════════════════════════════════════
CREATE TABLE order_item_addons (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_item_id UUID NOT NULL REFERENCES order_items(id) ON DELETE CASCADE,
  addon_id UUID REFERENCES dish_addons(id),
  addon_name VARCHAR(100) NOT NULL,
  addon_price DECIMAL(10,2) NOT NULL,
  quantity INTEGER DEFAULT 1,
  created_at TIMESTAMP DEFAULT NOW()
);

-- ═══════════════════════════════════════════════════
-- 13. COMMISSION RECORDS
-- ═══════════════════════════════════════════════════
CREATE TABLE commission_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id UUID NOT NULL REFERENCES restaurants(id),
  order_id UUID NOT NULL REFERENCES orders(id),
  order_total DECIMAL(10,2) NOT NULL,
  commission_rate DECIMAL(5,2) NOT NULL,
  commission_amount DECIMAL(10,2) NOT NULL,
  restaurant_earning DECIMAL(10,2) NOT NULL,
  period_month INTEGER,
  period_year INTEGER,
  status VARCHAR(20) DEFAULT 'pending',
  -- pending | paid | disputed
  paid_at TIMESTAMP,
  notes TEXT,
  created_at TIMESTAMP DEFAULT NOW()
);

-- ═══════════════════════════════════════════════════
-- 14. BANNERS & SPECIAL OFFERS
-- ═══════════════════════════════════════════════════
CREATE TABLE banners (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id UUID REFERENCES restaurants(id),
  title VARCHAR(200) NOT NULL,
  subtitle VARCHAR(200),
  image VARCHAR(255),
  link_type VARCHAR(20) DEFAULT 'none',
  link_value VARCHAR(255),
  badge_text VARCHAR(50),
  gradient_start VARCHAR(7),
  gradient_end VARCHAR(7),
  emoji VARCHAR(10),
  is_active BOOLEAN DEFAULT true,
  sort_order INTEGER DEFAULT 0,
  starts_at TIMESTAMP,
  ends_at TIMESTAMP,
  created_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE special_offers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id UUID NOT NULL REFERENCES restaurants(id),
  title VARCHAR(200) NOT NULL,
  subtitle VARCHAR(200),
  description TEXT,
  badge VARCHAR(50),
  badge_type VARCHAR(20) DEFAULT 'hot',
  original_price DECIMAL(10,2),
  offer_price DECIMAL(10,2),
  saving_amount DECIMAL(10,2),
  saving_percent DECIMAL(5,2),
  emoji VARCHAR(10),
  image_url TEXT,
  gradient_colors JSONB,
  promo_code VARCHAR(50) UNIQUE,
  max_uses INTEGER DEFAULT 100,
  used_count INTEGER DEFAULT 0,
  min_order_amount DECIMAL(10,2) DEFAULT 0,
  valid_order_types JSONB DEFAULT '["delivery","takeaway","dine_in"]',
  prep_time VARCHAR(50),
  terms JSONB,
  is_active BOOLEAN DEFAULT true,
  starts_at TIMESTAMP DEFAULT NOW(),
  ends_at TIMESTAMP,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

-- ═══════════════════════════════════════════════════
-- 15. NOTIFICATIONS
-- ═══════════════════════════════════════════════════
CREATE TABLE notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id UUID REFERENCES customers(id),
  restaurant_id UUID REFERENCES restaurants(id),
  type VARCHAR(50) NOT NULL,
  title VARCHAR(200) NOT NULL,
  body TEXT NOT NULL,
  data JSONB,
  is_read BOOLEAN DEFAULT false,
  sent_at TIMESTAMP DEFAULT NOW(),
  created_at TIMESTAMP DEFAULT NOW()
);

-- ═══════════════════════════════════════════════════
-- 16. ORDER STATUS HISTORY
-- ═══════════════════════════════════════════════════
CREATE TABLE order_status_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL REFERENCES orders(id),
  status VARCHAR(30) NOT NULL,
  changed_by_type VARCHAR(20),
  -- system | restaurant | driver | admin | customer
  changed_by_id UUID,
  note TEXT,
  created_at TIMESTAMP DEFAULT NOW()
);

-- ═══════════════════════════════════════════════════
-- 17. REVIEWS
-- ═══════════════════════════════════════════════════
CREATE TABLE reviews (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id UUID NOT NULL REFERENCES customers(id),
  restaurant_id UUID NOT NULL REFERENCES restaurants(id),
  order_id UUID NOT NULL REFERENCES orders(id),
  rating INTEGER CHECK (rating >= 1 AND rating <= 5),
  comment TEXT,
  reply TEXT,
  replied_at TIMESTAMP,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMP DEFAULT NOW()
);

-- ═══════════════════════════════════════════════════
-- 18. FAVORITES
-- ═══════════════════════════════════════════════════
CREATE TABLE favorites (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id UUID NOT NULL REFERENCES customers(id),
  dish_id UUID NOT NULL REFERENCES dishes(id),
  created_at TIMESTAMP DEFAULT NOW(),
  UNIQUE(customer_id, dish_id)
);

-- ═══════════════════════════════════════════════════
-- INDEXES for performance
-- ═══════════════════════════════════════════════════
CREATE INDEX idx_orders_restaurant ON orders(restaurant_id);
CREATE INDEX idx_orders_status ON orders(status);
CREATE INDEX idx_orders_created ON orders(created_at);
CREATE INDEX idx_orders_customer ON orders(customer_id);
CREATE INDEX idx_dishes_restaurant ON dishes(restaurant_id);
CREATE INDEX idx_dishes_category ON dishes(category_id);
CREATE INDEX idx_commission_restaurant ON commission_records(restaurant_id);
CREATE INDEX idx_commission_period ON commission_records(period_year, period_month);
