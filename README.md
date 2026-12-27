# ROYSON — Premium Men's Fashion (Headless Shopify)

An original, independent Next.js storefront for men's suits, formal & casual shirts, pants, chinos, blazers and coats — designed in an editorial luxury style (inspired by, not copied from, leading international menswear sites). No Liquid, no pre-designed theme. Every active product published to the Headless channel appears automatically; the commerce layer assigns it to an approved collection (`suits, formal-shirts, casual-shirts, pants, chinos, blazers, coats-outerwear`) inferred from its Shopify collection/product type/tags/title, else New Arrivals — so don't publish non-menswear lines to the Headless channel if they shouldn't surface.

Stack: Next.js (App Router) · TypeScript · Tailwind CSS v4 · GSAP + ScrollTrigger · Motion · Lucide · Shopify Storefront GraphQL + Cart API · GitHub · Vercel.

## Quick start

```bash
npm install
cp .env.example .env.local   # leave Shopify vars blank for demo mode
npm run dev                  # http://localhost:3000
npm run lint && npm run build
```

**Demo mode (default):** the full shop runs on a structured sample catalogue (`data/demo.ts`, 19 products in approved categories only). Cart/wishlist/search/filters all work; checkout explains that no payment is simulated. Add Shopify env vars (below) and the **same UI automatically serves live products, prices and variants** — Shopify is authoritative for pricing, discounts and inventory.

## Connect your existing Shopify store (Stage B)

Do **not** create a new store. In your existing Shopify admin:

1. **Install the Headless sales channel** (Apps → Shopify App Store → "Headless", by Shopify) on your existing store.
2. **Create a storefront** in the Headless app and grant it access to the products/collections you want to sell here.
3. **Configure Storefront API permissions**: products, collections, cart, customer account (if used). Add only the *public* Storefront access token to env vars.
4. **Publish products to the Headless channel** (product → Sales channels → Headless) and set status **Active**. That's all it takes — see "Add a product → it appears automatically" below.
5. **Product data hygiene (optional)** — the UI reads metafield `custom.category` = one of `suits, formal-shirts, casual-shirts, pants, chinos, blazers, coats-outerwear`, plus `custom.fit` (Slim Fit…), `custom.fabric`, `custom.occasion` (Business Wear…). Sizes/colours come from product options named `Size` and `Color`/`Colour`. If none of these are set, the category is inferred from the product's Shopify collections → product type → tags → title keywords, else it shows under New Arrivals until filed.
6. **Local env**: set `SHOPIFY_STORE_DOMAIN`, `SHOPIFY_STOREFRONT_ACCESS_TOKEN`, `SHOPIFY_STOREFRONT_API_VERSION` (a currently supported version, e.g. `2025-07`) in `.env.local`. Restart `npm run dev` and verify products/prices/variants match Shopify admin.
7. **Production**: add the same three vars in Vercel (Project → Settings → Environment Variables). Never commit `.env.local` (it's gitignored); never expose the token client-side — all Shopify calls happen in `lib/shopify/*` (server-only) and `/api/cart`, `/api/search` route handlers.

Caching: product queries revalidate every 60s (`next: { revalidate: 60 }`), so Shopify edits appear within a minute. For instant updates, register webhooks (events `products/*`, `collections/*`) at `POST /api/shopify/webhook` with the `SHOPIFY_WEBHOOK_SECRET` shared secret — `app/api/shopify/webhook/route.ts` validates the HMAC and revalidates the storefront immediately.

## Add a product → it appears automatically

1. Shopify admin → Products → Add product: title, description, price, images, variants (options named `Size` / `Color` read as size/colour on the page).
2. Status **Active** + publish to the **Headless** sales channel.
3. (Optional, only to control placement) add it to a Shopify collection named e.g. `Suits`, set product type, or tag it `suits` — see step 5 above for how the collection is inferred. Unfiled products appear under New Arrivals/home/search in the meantime; nothing has to be edited or redeployed in this repo.
4. It is live on the storefront within ~60s (instantly with the webhook above), including its own `/products/<handle>` page (rendered on demand — no rebuild) and the sitemap.

## Checkout & Razorpay

There is **no custom payment code**. The bag drawer calls Shopify's Cart API (`cartCreate`, `cartLinesAdd/Update/Remove`, `cartDiscountCodesUpdate` via `app/api/cart`), then "Secure Checkout" redirects to the cart's Shopify `checkoutUrl`. Your existing Razorpay configuration inside Shopify continues to handle payment, taxes, shipping and order management.

⚠️ **Before launch, test Razorpay end-to-end on the live headless checkout** (place a real/test order through Shopify's hosted checkout and confirm Razorpay appears, payment succeeds, and the order lands in Shopify). Do not claim Razorpay works until you've verified it on your store.

## Customer accounts & wishlist

`/account` uses Shopify Customer Account API patterns once you enable Customer Accounts on your Headless storefront (OAuth via Shopify's `/account` routes — wire `lib/shopify/customer.ts` similarly to `cart.ts`). The current page is an honest, non-simulated placeholder. Wishlist is guest localStorage (`royson-wishlist-v1`); syncing it per-customer needs a tiny backend (e.g. a Shopify metafield on the customer) — deliberately not faked.

## Structure

```
app/            routes: home, collections/[slug], products/[handle], occasion/[slug],
                search, account, wishlist, cart, about/contact/shipping/returns/
                size-guide/privacy/terms, api/cart, api/search, sitemap, robots
components/     layout (Header/Footer), products, collections, cart, search,
                providers (StoreProvider), ui (Reveal/Parallax, InfoPage)
lib/shopify/    server-only Storefront client + cart mutations
lib/commerce/   data layer: getProducts/getProduct/search (demo ↔ live)
lib/site.ts     brand + design tokens + APPROVED_COLLECTIONS allow-list
data/demo.ts    demo catalogue
types/          shared commerce types
```

Design tokens (colours, fonts, spacing) live in `app/globals.css` (`@theme`) and `lib/site.ts` — change the brand name/logo/palette there. Palette: White `#FFFFFF`, Ivory `#F7F6F2`, Charcoal `#191919`, Warm Stone `#D6CFC4`, Deep Navy `#1C2836`. Typography: Inter (UI) + Playfair Display (editorial headings).

## Deploy (GitHub → Vercel)

```bash
git add -A && git commit -m "ROYSON storefront"
git remote add origin <your-github-repo-url> && git push -u origin main
```

Import the repo in Vercel, set the three `SHOPIFY_*` env vars + `NEXT_PUBLIC_SITE_URL`, deploy. To preview without touching your live store/DNS: use the `*.vercel.app` URL first, test checkout/Razorpay there, and only repoint DNS to Vercel once approved. Run `npm run build` locally before pushing.

## Testing checklist

Navigation & mega-menus · all collection pages & filters/sorting · PDP variant→price/stock, gallery zoom · search (overlay + `/search`) · wishlist persistence · add/update/remove cart · cart persistence across refresh · Shopify connectivity & inventory · checkout redirect → Razorpay test order · mobile layouts · keyboard/axe basics · SEO metadata, sitemap, robots · production build.
