# Lustre & Lace

A demo online store for a premium wig and human hair brand in Lagos. Customers can shop, keep a wishlist, check out with Paystack and track orders. A secure admin at `/admin` manages orders, products, promotions, shipping, website content, seasonal themes and store branding.

Built with Next.js 16 (App Router), React 19, Tailwind CSS 4, Supabase (Postgres, Auth, Storage, row level security) and Paystack.

> **Demo content.** The brand, products, prices, reviews and sample orders are invented. Photo credits are in [CREDITS.md](CREDITS.md).

---

## What's inside

**Storefront**
- Home, shop with filters and search, category pages and product pages with variants.
- Bag, checkout, Paystack payment and order confirmation.
- Order tracking by order number and email, with signed links for guests.
- Accounts with order history and a wishlist. Guests can also keep a wishlist on their device.
- Policy pages, a FAQ, and a floating WhatsApp button.

**Admin (`/admin`, admins only)**
- Overview: revenue, orders, low stock, and the theme that is live now and next.
- Orders: filters, status updates with tracking numbers, packing slips and CSV export.
  - Cancelling a paid order returns its stock.
  - An order can't be marked shipped until it's paid.
- Products: images, variants by length or colour, hair details and sale windows (in Lagos time).
- Categories, customers, and admin roles (the last admin can't be removed).
- Promotions: discount codes and banners.
- Shipping: zones built from Nigerian states, city surcharges, free-delivery threshold, express delivery and pickup.
- Themes: 7 themes (Light, Dark, Christmas, Eid, Easter, Nigerian Independence, Black Friday).
  - Live preview at phone, tablet and desktop sizes, with save draft and publish.
  - Contrast warnings, and reset to the original design.
  - A date scheduler with priorities, and a manual override.
  - Campaigns with a countdown and a flash sale.
- Content: every page's text and images, with drafts, a preview and publishing.
- Media library: uploads are checked by their file contents, and an image that is in use can't be deleted.
- Store settings: business details, social links, logo, brand colours, fonts and the announcement bar.

**Safety rules built in**
- Payments are verified with Paystack on the server, through both the callback and a signed webhook.
- An order is marked paid only once, and only if the amount and currency match.
- Prices, discounts and shipping are always recalculated on the server.
- Stock is reserved inside a database transaction.
- Live Paystack keys are refused unless you turn them on on purpose.
- The service-role key and secrets never reach the browser.
- Row level security is on for every table:
  - Customers see only their own data.
  - Only admins can write to the catalogue or settings.
  - Nobody can make themselves an admin.
- **Genuine discounts only.** Black Friday, and any flash sale, can only feature products with a real sale price that lasts until the campaign ends. Publishing is blocked otherwise, and the storefront hides any item that isn't reduced. Expired campaigns are never shown as live.

---

## Run it on your computer

Needs Node.js 20 or later.

```bash
npm install
cp .env.example .env.local
```

Open `.env.local` and set `DEMO_ADMIN_PASSWORD` to a password of your choice. Then start the store:

```bash
npm run dev -- -p 3400
```

Open http://localhost:3400.

With no Supabase keys the app runs in **demo mode**:
- Sample data is stored in `.demo-store/` on your computer. Delete that folder to start fresh.
- Sign in at `/login` with `admin@lustreandlace.demo` and the password you set to reach `/admin`.
- Checkout works up to the payment step. Without Paystack keys, orders stay unpaid and nothing is charged.

Checks:

| Command | What it does |
| --- | --- |
| `npm run typecheck` | TypeScript |
| `npm run test:unit` | Theme scheduling, campaigns, genuine discounts, pricing, shipping, input safety |
| `npm run test:db` | Runs the real SQL migrations in an embedded Postgres and checks row level security and the order and payment functions |
| `npm run build` | Production build |

---

## Connect Supabase

1. Create a project at [supabase.com](https://supabase.com). The free plan is fine.
2. In **SQL Editor**, run these files in order. Paste each one and click Run:
   1. `supabase/migrations/0001_schema.sql`
   2. `supabase/migrations/0002_security.sql`
   3. `supabase/migrations/0003_functions.sql`
   4. `supabase/migrations/0004_storage.sql`, which creates the public `media` bucket for images
   5. `supabase/seed.sql` (optional), which loads the sample catalogue, content, themes and schedules
3. Go to **Project Settings → API** and copy these values into `.env.local`. On Vercel they go into the project's environment variables.
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`, the anon or publishable key
   - `SUPABASE_SERVICE_ROLE_KEY`. This one is **server only**: never put it in a `NEXT_PUBLIC_` variable.
4. Go to **Authentication → URL Configuration**:
   - Set the **Site URL** to your site address.
   - Add `https://YOUR-SITE/auth/callback` to the redirect URLs, plus `http://localhost:3400/auth/callback` for local work.
5. Set `ORDER_LINK_SECRET`. It is required with Supabase and signs guest order-tracking links. Generate one with:

   ```bash
   openssl rand -hex 32
   ```

Once all three Supabase keys are set, demo mode switches off automatically.

### Create the first admin

Nobody can sign up as an admin, by design.

1. Register a normal account on the site at `/register`, and confirm the email if Supabase asks you to.
2. In Supabase **SQL Editor**, run this with your email:

   ```sql
   update public.profiles set role = 'admin'
   where id = (select id from auth.users where email = 'you@example.com');
   ```

3. Sign out and back in, then open `/admin`.

After that, admins can give or remove the admin role from **Admin → Customers**.

---

## Connect Paystack (test mode)

1. In the [Paystack dashboard](https://dashboard.paystack.com), switch to **Test mode**.
2. Go to **Settings → API Keys & Webhooks** and copy the **test** keys:
   - `NEXT_PUBLIC_PAYSTACK_PUBLIC_KEY`, which starts with `pk_test_`
   - `PAYSTACK_SECRET_KEY`, which starts with `sk_test_` and is **server only**
3. Set the webhook URL to `https://YOUR-SITE/api/paystack/webhook`. Webhooks need a public address, so on your computer the callback alone confirms payments.
4. Set `NEXT_PUBLIC_APP_URL` to your site address with no trailing slash. Paystack sends customers back to `/api/paystack/callback`.
5. Pay with Paystack's test cards, for example `4084 0840 8408 4081`, any future expiry date, CVV `408`, PIN `0000` and OTP `123456`.

Live keys (`sk_live_`) are refused unless you set `PAYSTACK_ALLOW_LIVE=true`. Only do that once you've finished testing and the business details are real.

---

## Seasonal themes and the daily job

- Schedules are set in **Admin → Themes**. Every page works out which theme is live when it is requested, so a campaign starts and ends on time.
- When schedules overlap, the higher priority wins. On a tie, the one that started later wins.
- **Manual override** shows one theme regardless of the schedule.
- **Preview the store on a date** lets an admin see exactly what visitors will get at a future moment.
- `vercel.json` runs `/api/cron/theme-scheduler` once a day at 00:05 Lagos time, which fits the Vercel Hobby limit. It records the active theme and refreshes cached pages when the theme changes.
- Set `CRON_SECRET` to a long random string. Vercel sends it automatically, and calls without it get `401`.

---

## Deploy to Vercel through GitHub

The folder **`lustre-and-lace-upload`**, next to this project, holds every file ready for GitHub's web uploader:
- The files are **flat**, because Safari's uploader drops folders. A `/` in a path is written as `__`, so `src/app/page.tsx` becomes `src__app__page.tsx`.
- `npm run build` runs `restore-folders.mjs` first, which moves every file back into its folder before Next.js builds.

1. On GitHub (account `jtx-beep`), create a new repository called `lustre-and-lace`. Private is fine; tick **Add a README** so the `main` branch exists.
2. Open https://github.com/jtx-beep/lustre-and-lace/upload/main and drag in the files from `lustre-and-lace-upload`.
   - GitHub takes up to 100 files at a time, so upload in batches and commit each one.
   - The `UPLOAD-BATCHES.txt` file lists a suggested split.
3. On [vercel.com](https://vercel.com), click **Add New → Project**, import the repository, and keep the defaults (Framework: Next.js). Vercel's build command `npm run build` already includes the folder restore.
4. Add the environment variables from `.env.example`:
   - **Demo only:** `DEMO_ADMIN_PASSWORD`, `NEXT_PUBLIC_APP_URL` and `CRON_SECRET`.
   - **Real store:** add Supabase, `ORDER_LINK_SECRET` and the Paystack test keys.
5. Deploy. Then update `NEXT_PUBLIC_APP_URL`, the Supabase redirect URLs and the Paystack webhook URL to the Vercel address, and redeploy.

**Demo mode on Vercel:** without Supabase, data lives in the server's temporary storage. It resets whenever Vercel restarts the server, so changes made in the admin don't last. Connect Supabase for anything beyond a quick demo.

`ALLOW_INDEXING=false` keeps the site out of search engines until you set it to `true`.

---

## Project map

```
src/app/(store)/        storefront pages
src/app/admin/          admin pages (every page and action re-checks the admin role)
src/app/api/            checkout, Paystack callback and webhook, cron, media, cart quote
src/lib/                business rules: pricing.ts, themes/, admin/*-actions.ts, payments.ts, db/
src/proxy.ts            session refresh, sign-in redirects, admin preview headers
supabase/               SQL migrations and seed
scripts/                unit tests, database tests, seed generator
```
