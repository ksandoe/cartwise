# CartWise

A mobile-first Progressive Web App (PWA) that helps grocery shoppers search for food products, view nutrition and allergen details, discover comparable alternatives, and compare products side by side against their own priorities.

**Live app:** `<PASTE AWS AMPLIFY URL HERE>` (e.g. `https://main.xxxxxxxxxxxx.amplifyapp.com`)
**API base URL:** `https://gz1ekphrpj.execute-api.us-east-1.amazonaws.com`

## Features

- **Product Search** — centered search with a live suggestion dropdown
- **Product Details** — nutrition facts, ordered ingredients, allergen badges, star-to-save beside the product name
- **Discover Alternatives** — comparable products in the same category, with your allergen exclusions applied
- **Priorities** — numeric 1–10 importance ratings for the factors you care about; persisted between searches and sessions
- **Quick Allergen Filters** — allergen exclusions that stay active between searches
- **Side-by-Side Comparison** — up to 5 products; green highlight for best values, blue highlight for ties, centered allergen row
- **Saved Products + Buckets** — star products, then organize them into your own named groups (create / rename / delete / assign)
- **Accounts** — guests get a working anonymous session automatically; create an account (or sign in) to keep saved products and priorities across devices

## Tech Stack

| Layer     | Technology |
|-----------|------------|
| Frontend  | React 18 + Vite + react-router, deployed on **AWS Amplify** |
| API       | Node.js + Express, deployed on **AWS Lambda + API Gateway** (`serverless-http`; see `api/deploy.sh`) |
| Database  | **Supabase** (PostgreSQL), normalized per the project ERD + a `product_details` read view |
| Auth      | **Supabase Auth** — anonymous sign-in for guests, email/password for accounts |

## Architecture

```
client/ (React PWA)  ──HTTPS──>  api/ (Express on AWS Lambda)  ──>  Supabase Postgres
        │                                                            ▲
        └────────── Supabase Auth (anonymous + email sign-in) ───────┘
```

- The SPA calls the REST API for all data (`/api/products`, `/api/saved`, `/api/preferences`, `/api/buckets`).
- The API runs independently of the frontend and the database (Lambda function, also runnable as a local Express server).
- User-owned rows (`saved_products`, `saved_buckets`, `user_priorities`, `user_allergen_preferences`, `comparisons`) are keyed by `auth.users.id` and protected by row-level security; the API additionally enforces the bearer token's user id.
- `public.users` profiles are auto-created by the `on_auth_user_created` trigger for both anonymous and email users.

## Database setup (Supabase)

1. Create a project at [supabase.com](https://supabase.com).
2. In the SQL Editor (or `supabase db push`), run:
   - `supabase/migrations/001_initial_schema.sql`
   - `supabase/seed.sql` (14 demo products across 6 categories)
3. Enable **Authentication → Providers → Anonymous sign-ins** (required for guest sessions).
4. For a smooth demo, disable **Authentication → Email → Confirm email** (or confirm the demo user's email manually).
5. Copy your project URL, anon key, and service-role key from **Project Settings → API**.

## Local development

```bash
# API (http://localhost:3000)
cd api
npm install
cp .env.example .env      # fill in SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY
npm run dev

# Client (http://localhost:5173)
cd client
npm install
cp .env.example .env      # fill in VITE_API_URL, VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY
npm run dev
```

Smoke test the API: `BASE_URL=http://localhost:3000 bash tests/smoke.sh`
(pass `TEST_TOKEN=<supabase access token>` to also exercise the authenticated routes).

## Deployment

### API → AWS Lambda + API Gateway

The API runs as Lambda function `cartwise-api-dev-api` (nodejs22.x, `serverless-http` wrapping the Express app) behind HTTP API `gz1ekphrpj`. `api/serverless.yml` documents the Serverless Framework equivalent; the actual deploy on this account uses `api/deploy.sh` (plain AWS CLI, inline zip upload — no S3 deployment bucket needed):

```bash
cd api
./deploy.sh            # package + update code/config on the existing function
./deploy.sh --init     # first-time: create function + API Gateway + stage + invoke permission
```

Set `VITE_API_URL` in `client/.env` (and in Amplify → Environment variables) to the API endpoint, then rebuild the client.

### Client → AWS Amplify

1. Push this repo to GitHub.
2. Amplify console → **New app → Host web app** → connect the repo. The included `amplify.yml` builds `client/` and publishes `client/dist`.
3. Add `VITE_API_URL`, `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` under **Environment variables** (Amplify injects them at build time) and trigger a rebuild.

## Demo instructions

- **Guest use:** open the app — an anonymous session is created automatically. Search `milk`, open a product, star it, add it to a comparison, set priorities, create a bucket.
- **Create an account:** Sign in → enter an email + password → **Create Account** (the guest session converts, keeping your saved items). Suggested demo user: `demo@cartwise.app` / any 6+ character password.
- **What to verify:** quick allergen filters persist between searches; comparison shows green best-value cells and blue tie cells; saved products can be assigned to buckets; products data comes from Supabase, not mock files.

## Known issues / incomplete

- Product images are placeholder URLs (`via.placeholder.com`).
- Comparison history is stored in `comparisons`/`comparison_products` but there is no history screen yet.
- Priority tie-breaker ranks are assigned automatically by importance value; a manual drag-to-reorder UI is not implemented (spec item still open).
- `db/` contains the earlier Specification 2.0 scripts for reference; `supabase/migrations/` + `supabase/seed.sql` are the canonical Level 3 schema.

## Repository layout

```
cartwise/
├── client/              # React PWA frontend (deployed to AWS Amplify)
├── api/                 # Express REST API (deployed to AWS Lambda via Serverless)
│   ├── src/routes/      # products, saved, preferences, buckets
│   ├── src/middleware/  # auth (Supabase bearer token)
│   ├── src/handler.js   # Lambda entry (serverless-http)
│   └── serverless.yml
├── supabase/
│   ├── migrations/      # 001_initial_schema.sql (canonical Level 3 schema)
│   └── seed.sql         # demo products/brands/allergens
├── db/                  # legacy Spec 2.0 SQL (superseded, kept for reference)
├── tests/smoke.sh       # API smoke test
├── amplify.yml          # Amplify build config for client/
└── docs/                # PRD, task list, workspace rules
```
