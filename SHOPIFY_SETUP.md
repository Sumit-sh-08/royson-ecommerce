# ROYSON × Shopify setup — step by step

This site is a headless storefront: product data, cart and checkout come from
your existing Shopify store (`roysontailors.com`). Nothing is hardcoded — add
or edit a product in Shopify Admin and it appears here within ~60 seconds
(instantly, if the optional webhook below is configured).

**Current status (verified locally):** the connection works — 5 live products
are reachable (1 Suit, 4 shirts), and the Cart API returns a real Shopify
checkout URL. Two things still need *your* action: rotating the access token
(step 1) and setting the same variables in Netlify (step 3, the reason the
live site at royson-ecommerce.netlify.app was showing no products).

---

## 1. ⚠️ Rotate the Storefront access token FIRST

A real token was previously committed to this repository in `.env.example`
(it is in the git history). Treat it as exposed:

1. Shopify Admin → **Settings → Apps → Headless** → your storefront →
   **API access** → rotate/regenerate the Storefront API access token.
2. Use the **new** token in the steps below. Never paste a real token into
   `.env.example`, source code, or chat.

## 2. Local setup (`.env.local`)

`.env.local` is gitignored — never commit it. It should contain:

```ini
NEXT_PUBLIC_SITE_URL=http://localhost:3000
SHOPIFY_STORE_DOMAIN=6ac1hw-x1.myshopify.com
SHOPIFY_STOREFRONT_ACCESS_TOKEN=<your NEW token from step 1>
SHOPIFY_STOREFRONT_API_VERSION=2026-10
SHOPIFY_WEBHOOK_SECRET=
```

Rules that matter:

- `SHOPIFY_STORE_DOMAIN` must be your **myshopify.com** domain (above),
  **not** `roysontailors.com`. The custom domain redirects browsers fine but
  the Storefront GraphQL API only answers on the myshopify.com host.
- The token only works for products **published to the Headless sales
  channel** (step 4).
- Run `npm run shopify:check` — it validates everything above and prints
  product counts per category without ever showing the token.

## 3. Netlify setup (production — this is why the live site was empty)

The live site returned `[]` because these variables were not set in Netlify
(at least the Shopify ones). In Netlify dashboard:

1. **Site settings → Environment variables** → add exactly:
   - `SHOPIFY_STORE_DOMAIN` = `6ac1hw-x1.myshopify.com`
   - `SHOPIFY_STOREFRONT_ACCESS_TOKEN` = your new token
   - `SHOPIFY_STOREFRONT_API_VERSION` = `2026-10`
   - `NEXT_PUBLIC_SITE_URL` = `https://royson-ecommerce.netlify.app`
   - (optional) `SHOPIFY_WEBHOOK_SECRET` = see step 5
   - plus your existing non-Shopify variables (Resend, session secret, etc.)
2. **Deploys → Trigger deploy → Deploy site** (env changes need a new deploy;
   the build reads them server-side at runtime/functions).
3. Verify: open `https://royson-ecommerce.netlify.app/api/products` — it
   should list your real products. If Shopify is misconfigured it now returns
   a clear `503 shopify_not_configured` / `502 shopify_unavailable` instead of
   a misleading empty `200 []`.

Build settings are pinned in `netlify.toml`: build command `npm run build`,
publish `.next`, native Next.js plugin. Do **not** switch to a static export —
cart/checkout/product pages need the server runtime.

## 4. Shopify Admin: publish products to Headless (per product)

For every product you want on the website:

1. **Products → (product) → Status: Active**
2. **Publishing / Sales channels → manage → enable “Headless”**
   (products not published to Headless are invisible to this site on purpose)
3. Set **Product type** — this is the primary category signal:
   `Suit`, `Formal Shirt`, `Casual Shirt`, `Pants`, `Trousers`, `Chino`,
   `Blazer`, `Sport Coat`, `Coat`, `Jacket`, … (see mapping below)
4. Give every size/colour variant a price; variants with no inventory show
   as sold out (the current “Suit” is sold out — set inventory or enable
   “continue selling when out of stock” if it should be purchasable).
5. Optional: `custom.category` metafield overrides everything;
   `custom.fit`, `custom.fabric`, `custom.occasion` power the filters.

## 5. (Optional, recommended) Instant webhook refresh

Without this, changes appear within ~60 s (ISR). With it, immediately:

1. Generate a secret: `openssl rand -hex 32`
2. Set it as `SHOPIFY_WEBHOOK_SECRET` in `.env.local` **and** Netlify.
3. Shopify Admin → **Settings → Notifications → Webhooks** → create webhooks
   for `Product creation`, `Product update`, `Product deletion`
   (and collection equivalents), URL:
   `https://royson-ecommerce.netlify.app/api/shopify/webhook`
   (format **JSON**), and paste the same secret into Shopify's
   “shared secret” field when prompted.
4. Redeploy after setting the env var.

## 6. How categorisation works

Priority: `custom.category` metafield → **Product type** → Shopify standard
category → collections → tags → title. Examples: `Suit/Tuxedo → Suits`,
`Formal Shirt/Dress Shirt → Formal Shirts`, `Casual Shirt → Casual Shirts`,
`Pants/Trousers → Pants`, `Chino → Chinos`, `Blazer/Sport Coat → Blazers`,
`Coat/Jacket/Overcoat → Coats & Outerwear`. Anything unmatched shows under
**New Arrivals** until you set a recognisable Product type. Bare `Shirt`
defaults to Formal Shirts unless “casual” appears anywhere in the product.

## 7. Daily commands

```bash
npm run shopify:check   # diagnose env/domain/token/products/cart (never prints secrets)
npm test                # unit tests (categorisation, pricing, cart errors…)
npm run lint
npx tsc --noEmit
npm run build
npm run dev             # local dev on http://localhost:3000
```

## 8. Checkout

Bag → **Secure Checkout** creates a real Shopify cart (correct variant IDs,
quantity/discount via the Cart API) and redirects to your Shopify-hosted
`checkoutUrl`, where your existing payment gateway (Razorpay) takes payment
and the order appears in Shopify Admin. No separate payment code exists here.
If Shopify is unreachable the bag shows an error — it never invents a fake
cart. **Do not place a real test order** unless you intend to fulfil/refund it.
