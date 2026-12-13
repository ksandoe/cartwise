-- ============================================================================
-- CartWise — Seed Data (Level 3 schema)
-- Run after supabase/migrations/001_initial_schema.sql
-- Idempotent: safe to re-run (name+brand / PK guards prevent duplicates).
-- ============================================================================

BEGIN;

-- ─────────────────────────────────────────────────────────────
-- Allergen master list (also drives the quick-filter options)
-- ─────────────────────────────────────────────────────────────
INSERT INTO allergens (name) VALUES
  ('peanuts'), ('tree nuts'), ('dairy'), ('soy'), ('wheat'),
  ('gluten'), ('eggs'), ('fish'), ('shellfish'), ('sesame')
ON CONFLICT (name) DO NOTHING;

-- ─────────────────────────────────────────────────────────────
-- Staging table for product seed rows
-- ingredients uses '|' as separator; allergens as a text array
-- ─────────────────────────────────────────────────────────────
CREATE TEMPORARY TABLE seed_products (
  name         TEXT,
  brand        TEXT,
  category     TEXT,
  description  TEXT,
  image_url    TEXT,
  serving_size TEXT,
  calories     INTEGER,
  protein      NUMERIC,
  carbs        NUMERIC,
  sugar        NUMERIC,
  fiber        NUMERIC,
  sodium       NUMERIC,
  ingredients  TEXT,
  allergens    TEXT[]
) ON COMMIT DROP;

INSERT INTO seed_products VALUES
  ('Oatly Oat Milk', 'Oatly', 'Dairy Alternative',
   'Creamy oat-based milk alternative.',
   'https://via.placeholder.com/300x300?text=Oatly+Oat+Milk', '1 cup (240ml)',
   140, 3, 16, 7, 2, 105,
   'Water|Oats (10%)|Rapeseed oil|Calcium carbonate|Vitamin D2|Vitamin B12|Sea salt',
   '{}'),
  ('Silk Almond Milk', 'Silk', 'Dairy Alternative',
   'Unsweetened almond milk alternative.',
   'https://via.placeholder.com/300x300?text=Silk+Almond+Milk', '1 cup (240ml)',
   60, 1, 1, 0, 1, 170,
   'Almondmilk (filtered water, almonds)|Sea salt|Gellan gum|Locust bean gum|Sunflower lecithin|Natural flavor|Vitamin A palmitate|Vitamin D2|Vitamin E',
   '{tree nuts}'),
  ('Silk Soy Milk', 'Silk', 'Dairy Alternative',
   'Original soy milk alternative.',
   'https://via.placeholder.com/300x300?text=Silk+Soy+Milk', '1 cup (240ml)',
   100, 7, 8, 6, 1, 120,
   'Soymilk (filtered water, soybeans)|Cane sugar|Sea salt|Carrageenan|Natural flavor|Vitamin A palmitate|Vitamin D2|Riboflavin|Vitamin B12',
   '{soy}'),
  ('Nature Valley Protein Granola', 'Nature Valley', 'Breakfast',
   'Crunchy granola with soy protein.',
   'https://via.placeholder.com/300x300?text=Nature+Valley+Protein', '2/3 cup (55g)',
   190, 10, 30, 6, 3, 95,
   'Whole grain oats|Sugar|Soy protein isolate|Palm oil|Honey|Crisp rice (rice flour, sugar, malt syrup, salt)|Almonds|Sea salt|Vitamin E',
   '{soy,tree nuts}'),
  ('Kashi GOLEAN Cereal', 'Kashi', 'Breakfast',
   'High-protein, high-fiber breakfast cereal.',
   'https://via.placeholder.com/300x300?text=Kashi+GOLEAN', '1 cup (58g)',
   140, 13, 30, 9, 10, 125,
   'Whole grain rolled oats|Whole grain wheat|Soy protein crisps (soy protein isolate, rice flour)|Sugar|Rice|Honey|Sea salt|Molasses',
   '{soy,wheat}'),
  ('Cheerios', 'General Mills', 'Breakfast',
   'Toasted whole grain oat cereal.',
   'https://via.placeholder.com/300x300?text=Cheerios', '1.5 cup (39g)',
   100, 3, 20, 1, 3, 140,
   'Whole grain oats|Corn starch|Sugar|Salt|Tripotassium phosphate|Vitamin E',
   '{}'),
  ('Justin''s Almond Butter', 'Justin''s', 'Spreads',
   'Classic almond butter spread.',
   'https://via.placeholder.com/300x300?text=Almond+Butter', '2 tbsp (32g)',
   190, 7, 6, 3, 3, 0,
   'Dry roasted almonds|Organic cane sugar|Palm oil|Sea salt',
   '{tree nuts}'),
  ('Jif Creamy Peanut Butter', 'Jif', 'Spreads',
   'Classic creamy peanut butter.',
   'https://via.placeholder.com/300x300?text=Peanut+Butter', '2 tbsp (33g)',
   190, 7, 8, 3, 2, 140,
   'Roasted peanuts|Sugar|Molasses|Fully hydrogenated vegetable oils (rapeseed, soybean)|Salt',
   '{peanuts,soy}'),
  ('SunButter Sunflower Spread', 'SunButter', 'Spreads',
   'Nut-free sunflower seed spread.',
   'https://via.placeholder.com/300x300?text=SunButter', '2 tbsp (32g)',
   200, 7, 7, 4, 4, 120,
   'Roasted sunflower seeds|Sugar|Salt',
   '{}'),
  ('Chobani Greek Yogurt Plain', 'Chobani', 'Dairy',
   'Nonfat plain Greek yogurt.',
   'https://via.placeholder.com/300x300?text=Greek+Yogurt', '3/4 cup (170g)',
   100, 17, 6, 4, 0, 60,
   'Cultured pasteurized nonfat milk|Live and active cultures',
   '{dairy}'),
  ('Organic Valley Whole Milk', 'Organic Valley', 'Dairy',
   'Organic whole milk.',
   'https://via.placeholder.com/300x300?text=Whole+Milk', '1 cup (240ml)',
   150, 8, 12, 12, 0, 120,
   'Organic grade A milk|Vitamin D3',
   '{dairy}'),
  ('Bob''s Red Mill Gluten Free Oats', 'Bob''s Red Mill', 'Grains',
   'Gluten free whole grain rolled oats.',
   'https://via.placeholder.com/300x300?text=GF+Oats', '1/2 cup dry (48g)',
   150, 5, 27, 1, 4, 0,
   'Gluten free whole grain rolled oats',
   '{}'),
  ('Quaker Old Fashioned Oats', 'Quaker', 'Grains',
   '100% whole grain rolled oats.',
   'https://via.placeholder.com/300x300?text=Quaker+Oats', '1/2 cup dry (40g)',
   150, 5, 27, 1, 4, 0,
   'Whole grain rolled oats',
   '{}'),
  ('Larabar Peanut Butter Bar', 'Larabar', 'Snacks',
   'Fruit and nut energy bar.',
   'https://via.placeholder.com/300x300?text=Larabar+PB', '1 bar (48g)',
   210, 6, 24, 18, 4, 0,
   'Dates|Peanuts|Sea salt',
   '{peanuts}'),
  ('Kind Dark Chocolate Nuts Bar', 'Kind', 'Snacks',
   'Nut bar with dark chocolate.',
   'https://via.placeholder.com/300x300?text=Kind+Bar', '1 bar (40g)',
   180, 6, 16, 7, 7, 125,
   'Almonds|Peanuts|Honey|Dark chocolate (sugar, cocoa mass, cocoa butter, soy lecithin)|Glucose syrup|Sea salt',
   '{peanuts,tree nuts,soy}');

-- ─────────────────────────────────────────────────────────────
-- Brands
-- ─────────────────────────────────────────────────────────────
INSERT INTO brands (name)
SELECT DISTINCT brand FROM seed_products
ON CONFLICT (name) DO NOTHING;

-- ─────────────────────────────────────────────────────────────
-- Products
-- ─────────────────────────────────────────────────────────────
INSERT INTO products (brand_id, name, description, category, image_url, serving_size)
SELECT b.id, s.name, s.description, s.category, s.image_url, s.serving_size
FROM seed_products s
JOIN brands b ON b.name = s.brand
WHERE NOT EXISTS (
  SELECT 1 FROM products p
  JOIN brands pb ON pb.id = p.brand_id
  WHERE p.name = s.name AND pb.name = s.brand
);

-- ─────────────────────────────────────────────────────────────
-- Nutrition (1:1)
-- ─────────────────────────────────────────────────────────────
INSERT INTO nutrition (product_id, calories, protein_g, carbohydrates_g, sugar_g, fiber_g, sodium_mg)
SELECT p.id, s.calories, s.protein, s.carbs, s.sugar, s.fiber, s.sodium
FROM seed_products s
JOIN products p   ON p.name = s.name
JOIN brands b     ON b.id = p.brand_id AND b.name = s.brand
ON CONFLICT (product_id) DO NOTHING;

-- ─────────────────────────────────────────────────────────────
-- Ingredients (one row per ingredient, ordered)
-- ─────────────────────────────────────────────────────────────
INSERT INTO ingredients (product_id, position, name)
SELECT p.id, ord, trim(ingredient)
FROM seed_products s
JOIN products p   ON p.name = s.name
JOIN brands b     ON b.id = p.brand_id AND b.name = s.brand
CROSS JOIN LATERAL unnest(string_to_array(s.ingredients, '|'))
  WITH ORDINALITY AS ing(ingredient, ord)
ON CONFLICT (product_id, position) DO NOTHING;

-- ─────────────────────────────────────────────────────────────
-- Product allergens (join associative)
-- ─────────────────────────────────────────────────────────────
INSERT INTO product_allergens (product_id, allergen_id)
SELECT p.id, a.id
FROM seed_products s
JOIN products p   ON p.name = s.name
JOIN brands b     ON b.id = p.brand_id AND b.name = s.brand
CROSS JOIN LATERAL unnest(s.allergens) AS an(name)
JOIN allergens a  ON a.name = an.name
ON CONFLICT (product_id, allergen_id) DO NOTHING;

COMMIT;
