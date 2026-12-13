-- ============================================================================
-- CartWise — Level 3 Consolidated Schema
-- Supabase migration 001
--
-- Replaces the two conflicting schemas from Prototype 2
-- (db/01_schema.sql session-key model and the old JSONB migration).
--
-- Model follows DATA SCHEMA.pdf + Level 3 spec additions:
--   Strong entities:   users, products, brands, allergens, saved_buckets,
--                      comparisons
--   Dependent/weak:    nutrition, ingredients, user_priorities,
--                      user_allergen_preferences
--   Associative:       product_allergens, saved_products, comparison_products
--
-- Identity: public.users is 1:1 with auth.users (works for both anonymous
-- sign-ins and email accounts). All user-owned rows are keyed by auth.uid().
--
-- product_details is a read view that flattens the normalized model into the
-- exact shape the API and client consume (brand name, single category label,
-- comma-separated ingredients, allergens as text[]).
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ─────────────────────────────────────────────────────────────
-- Catalog entities (public read)
-- ─────────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS brands (
  id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name        TEXT NOT NULL UNIQUE,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS products (
  id           UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  brand_id     UUID REFERENCES brands(id) ON DELETE SET NULL,
  name         TEXT NOT NULL,
  description  TEXT,
  category     TEXT,                 -- primary category label (alternatives matching)
  image_url    TEXT,
  serving_size TEXT,
  barcode      TEXT,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Nutrition is 1:1 with product in the current model.
CREATE TABLE IF NOT EXISTS nutrition (
  product_id       UUID PRIMARY KEY REFERENCES products(id) ON DELETE CASCADE,
  calories         INTEGER CHECK (calories IS NULL OR calories >= 0),
  protein_g        NUMERIC(8,2) CHECK (protein_g IS NULL OR protein_g >= 0),
  carbohydrates_g  NUMERIC(8,2) CHECK (carbohydrates_g IS NULL OR carbohydrates_g >= 0),
  sugar_g          NUMERIC(8,2) CHECK (sugar_g IS NULL OR sugar_g >= 0),
  fiber_g          NUMERIC(8,2) CHECK (fiber_g IS NULL OR fiber_g >= 0),
  sodium_mg        NUMERIC(8,2) CHECK (sodium_mg IS NULL OR sodium_mg >= 0)
);

-- One row per ingredient, ordered by predominance.
CREATE TABLE IF NOT EXISTS ingredients (
  product_id  UUID NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  position    INTEGER NOT NULL,
  name        TEXT NOT NULL,
  PRIMARY KEY (product_id, position)
);

CREATE TABLE IF NOT EXISTS allergens (
  id    UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name  TEXT NOT NULL UNIQUE
);

CREATE TABLE IF NOT EXISTS product_allergens (
  product_id   UUID NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  allergen_id  UUID NOT NULL REFERENCES allergens(id) ON DELETE CASCADE,
  PRIMARY KEY (product_id, allergen_id)
);

-- ─────────────────────────────────────────────────────────────
-- User-owned entities (keyed by auth.users.id)
-- ─────────────────────────────────────────────────────────────

-- Application profile. Created automatically by the auth trigger below.
CREATE TABLE IF NOT EXISTS users (
  id          UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email       TEXT,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- One row per selected priority factor. Importance 1-10, rank = tie-breaker.
CREATE TABLE IF NOT EXISTS user_priorities (
  user_id     UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  factor      TEXT NOT NULL,
  importance  INTEGER NOT NULL CHECK (importance >= 1 AND importance <= 10),
  rank        INTEGER NOT NULL CHECK (rank >= 1),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, factor)
);

-- Quick allergen filters (allergens the user wants to avoid).
CREATE TABLE IF NOT EXISTS user_allergen_preferences (
  user_id      UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  allergen_id  UUID NOT NULL REFERENCES allergens(id) ON DELETE CASCADE,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, allergen_id)
);

-- Named groups the user creates to organize saved products.
CREATE TABLE IF NOT EXISTS saved_buckets (
  id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id     UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name        TEXT NOT NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, name)
);

CREATE TABLE IF NOT EXISTS saved_products (
  id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id     UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  product_id  UUID NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  bucket_id   UUID REFERENCES saved_buckets(id) ON DELETE SET NULL,
  saved_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, product_id)
);

-- Optional comparison history.
CREATE TABLE IF NOT EXISTS comparisons (
  id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id     UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS comparison_products (
  comparison_id  UUID NOT NULL REFERENCES comparisons(id) ON DELETE CASCADE,
  product_id     UUID NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  PRIMARY KEY (comparison_id, product_id)
);

-- ─────────────────────────────────────────────────────────────
-- Read view: flat product shape used by the API/client
-- ─────────────────────────────────────────────────────────────

CREATE OR REPLACE VIEW product_details AS
SELECT
  p.id,
  p.name,
  b.name            AS brand,
  p.category,
  p.description,
  p.image_url,
  p.serving_size,
  p.barcode,
  n.calories,
  n.protein_g,
  n.carbohydrates_g,
  n.sugar_g,
  n.fiber_g,
  n.sodium_mg,
  (
    SELECT string_agg(i.name, ', ' ORDER BY i.position)
    FROM ingredients i
    WHERE i.product_id = p.id
  ) AS ingredients,
  COALESCE(
    (
      SELECT array_agg(a.name ORDER BY a.name)
      FROM product_allergens pa
      JOIN allergens a ON a.id = pa.allergen_id
      WHERE pa.product_id = p.id
    ),
    '{}'::text[]
  ) AS allergens,
  p.created_at
FROM products p
LEFT JOIN brands b    ON b.id = p.brand_id
LEFT JOIN nutrition n ON n.product_id = p.id;

-- ─────────────────────────────────────────────────────────────
-- Indexes
-- ─────────────────────────────────────────────────────────────

CREATE INDEX IF NOT EXISTS idx_products_name        ON products(name);
CREATE INDEX IF NOT EXISTS idx_products_category    ON products(category);
CREATE INDEX IF NOT EXISTS idx_products_brand_id    ON products(brand_id);
CREATE INDEX IF NOT EXISTS idx_ingredients_product  ON ingredients(product_id);
CREATE INDEX IF NOT EXISTS idx_saved_products_user  ON saved_products(user_id);
CREATE INDEX IF NOT EXISTS idx_saved_products_bucket ON saved_products(bucket_id);
CREATE INDEX IF NOT EXISTS idx_saved_buckets_user   ON saved_buckets(user_id);
CREATE INDEX IF NOT EXISTS idx_comparisons_user     ON comparisons(user_id);

-- ─────────────────────────────────────────────────────────────
-- Row Level Security
-- Catalog tables: public read (products data is not user-private).
-- User-owned tables: each user sees only their own rows.
-- ─────────────────────────────────────────────────────────────

ALTER TABLE brands                    ENABLE ROW LEVEL SECURITY;
ALTER TABLE products                  ENABLE ROW LEVEL SECURITY;
ALTER TABLE nutrition                 ENABLE ROW LEVEL SECURITY;
ALTER TABLE ingredients               ENABLE ROW LEVEL SECURITY;
ALTER TABLE allergens                 ENABLE ROW LEVEL SECURITY;
ALTER TABLE product_allergens         ENABLE ROW LEVEL SECURITY;
ALTER TABLE users                     ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_priorities           ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_allergen_preferences ENABLE ROW LEVEL SECURITY;
ALTER TABLE saved_buckets             ENABLE ROW LEVEL SECURITY;
ALTER TABLE saved_products            ENABLE ROW LEVEL SECURITY;
ALTER TABLE comparisons               ENABLE ROW LEVEL SECURITY;
ALTER TABLE comparison_products       ENABLE ROW LEVEL SECURITY;

-- Public read policies (catalog data)
CREATE POLICY "brands are publicly readable"
  ON brands FOR SELECT USING (true);
CREATE POLICY "products are publicly readable"
  ON products FOR SELECT USING (true);
CREATE POLICY "nutrition is publicly readable"
  ON nutrition FOR SELECT USING (true);
CREATE POLICY "ingredients are publicly readable"
  ON ingredients FOR SELECT USING (true);
CREATE POLICY "allergens are publicly readable"
  ON allergens FOR SELECT USING (true);
CREATE POLICY "product_allergens are publicly readable"
  ON product_allergens FOR SELECT USING (true);

-- users profile
CREATE POLICY "users can view own profile"
  ON users FOR SELECT USING (auth.uid() = id);
CREATE POLICY "users can update own profile"
  ON users FOR UPDATE USING (auth.uid() = id);

-- user_priorities
CREATE POLICY "users can view own priorities"
  ON user_priorities FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "users can create own priorities"
  ON user_priorities FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "users can update own priorities"
  ON user_priorities FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "users can delete own priorities"
  ON user_priorities FOR DELETE USING (auth.uid() = user_id);

-- user_allergen_preferences
CREATE POLICY "users can view own allergen prefs"
  ON user_allergen_preferences FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "users can create own allergen prefs"
  ON user_allergen_preferences FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "users can delete own allergen prefs"
  ON user_allergen_preferences FOR DELETE USING (auth.uid() = user_id);

-- saved_buckets
CREATE POLICY "users can view own buckets"
  ON saved_buckets FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "users can create own buckets"
  ON saved_buckets FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "users can update own buckets"
  ON saved_buckets FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "users can delete own buckets"
  ON saved_buckets FOR DELETE USING (auth.uid() = user_id);

-- saved_products
CREATE POLICY "users can view own saved products"
  ON saved_products FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "users can create own saved products"
  ON saved_products FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "users can update own saved products"
  ON saved_products FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "users can delete own saved products"
  ON saved_products FOR DELETE USING (auth.uid() = user_id);

-- comparisons
CREATE POLICY "users can view own comparisons"
  ON comparisons FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "users can create own comparisons"
  ON comparisons FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "users can delete own comparisons"
  ON comparisons FOR DELETE USING (auth.uid() = user_id);

-- comparison_products: visible through parent comparison ownership
CREATE POLICY "users can view own comparison items"
  ON comparison_products FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM comparisons c
      WHERE c.id = comparison_id AND c.user_id = auth.uid()
    )
  );
CREATE POLICY "users can create own comparison items"
  ON comparison_products FOR INSERT WITH CHECK (
    EXISTS (
      SELECT 1 FROM comparisons c
      WHERE c.id = comparison_id AND c.user_id = auth.uid()
    )
  );
CREATE POLICY "users can delete own comparison items"
  ON comparison_products FOR DELETE USING (
    EXISTS (
      SELECT 1 FROM comparisons c
      WHERE c.id = comparison_id AND c.user_id = auth.uid()
    )
  );

-- ─────────────────────────────────────────────────────────────
-- Auth trigger: create a public.users profile for every new
-- auth.users row (covers anonymous sign-ins and email accounts).
-- ─────────────────────────────────────────────────────────────

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.users (id, email)
  VALUES (NEW.id, NEW.email)
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();
