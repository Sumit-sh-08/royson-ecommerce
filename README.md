# ROYSON — Premium Men's Fashion (Headless Shopify)

An original, independent Next.js storefront for men's suits, formal & casual shirts, pants, chinos, blazers and coats — designed in an editorial luxury style (inspired by, not copied from, leading international menswear sites). No Liquid, no pre-designed theme. Every active product published to the Headless channel appears automatically; the commerce layer assigns it to its approved collection (`suits, formal-shirts, casual-shirts, pants, chinos, blazers, coats-outerwear`) inferred from its `custom.category` metafield, Shopify standard category, collections, product type, tags or title (`lib/commerce/category.ts`), else New Arrivals — so don't publish non-menswear lines to the Headless channel if they shouldn't surface.

Stack: Next.js (App Router) · TypeScript · Tailwind CSS v4 · GSAP + ScrollTrigger · Motion · Lucide · Shopify Storefront GraphQL + Cart API · Shopify Customer Account API · Resend · Upstash Redis · GitHub · Vercel.

## Quick start

```bash
npm install
cp .env.example .env.local   # catalogue stays empty until Shopify vars are added
npm run dev                  # http://localhost:3000
npm test                     # dependency-free unit/integration suite
npx tsc --noEmit && npm run lint && npm run build
```

**No demo catalogue:** products come only from Shopify. Until the Shopify env vars below are configured (and products are published to the Headless channel), collection/search/product pages are empty — the landing page and navigation are unaffected. Once connected, the same UI serves live products, prices and variants automatically — Shopify is authoritative for pricing, discounts and inventory.

Customer sign-in, buyer-identity checkout and contact delivery are **never simulated in production**. If their credentials are not configured, the UI shows a clear unavailable state (or the API fails closed) instead of pretending to succeed. Exception: in local development only, contact enquiries without a Resend key are logged to the dev-server terminal (clearly marked NOT emailed) so the flow can be tested. No `.env.local`, secrets or provider credentials are committed.

## Environment variables

All variables are documented in [`.env.example`](.env.example). Copy it to `.env.local` (gitignored) and fill in what you have. Never expose server secrets with a `NEXT_PUBLIC_` prefix.

| Group | Variables |
| --- | --- |
| Site | `NEXT_PUBLIC_SITE_URL` (public origin, no trailing slash; **must be `https://` in production**) |
| Shopify Storefront | `SHOPIFY_STORE_DOMAIN`, `SHOPIFY_STOREFRONT_ACCESS_TOKEN`, `SHOPIFY_STOREFRONT_API_VERSION`, `SHOPIFY_WEBHOOK_SECRET` |
| Shopify Customer Accounts | `SHOPIFY_CUSTOMER_ACCOUNT_CLIENT_ID`, `SHOPIFY_CUSTOMER_ACCOUNT_CLIENT_SECRET`, optional `SHOPIFY_CUSTOMER_ACCOUNT_REDIRECT_URI`, `SHOPIFY_CUSTOMER_ACCOUNT_POST_LOGOUT_REDIRECT_URI`, `SHOPIFY_CUSTOMER_ACCOUNT_SCOPE`, `SHOPIFY_CUSTOMER_ACCOUNT_LOCALE`, `SHOPIFY_CUSTOMER_ACCOUNT_REGION_COUNTRY` |
| Session / signing secret | `CUSTOMER_SESSION_SECRET` (≥ 32 random chars, e.g. `openssl rand -hex 32`; **required** for account sign-in and contact form), optional `CUSTOMER_SESSION_MAX_AGE_SECONDS` (300–7776000, default 14 days) |
| Contact delivery (Resend) | `RESEND_API_KEY`, `CONTACT_FROM_EMAIL`, `CONTACT_TO_EMAIL` |
| Contact rate limiting (Upstash) | `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` (optional; persistent limits when set) |
| Optional public details | `CONTACT_BUSINESS_EMAIL`, `CONTACT_PHONE`, `CONTACT_WHATSAPP_URL` (https only), `CONTACT_ADDRESS`, `CONTACT_HOURS` (use `\n` for line breaks) |

## Connect your existing Shopify store

Do **not** create a new store. Use your existing Shopify store as the single source of truth for products, customers, orders, payments and fulfilment.

### Storefront catalogue, cart and checkout

In your existing Shopify admin:

1. **Install the Headless sales channel** (Apps → Shopify App Store → "Headless", by Shopify) on your existing store.
2. **Create a storefront** in the Headless app and grant it access to the products/collections you want to sell here.
3. **Configure Storefront API permissions**: products, collections, cart. Add only the *public* Storefront access token to env vars (server-side only).
4. **Publish products to the Headless channel** (product → Sales channels → Headless) and set status **Active**. That's all it takes — see "Add a product → it appears automatically" below.
5. **Product data hygiene (optional)** — the UI reads metafield `custom.category` = one of `suits, formal-shirts, casual-shirts, pants, chinos, blazers, coats-outerwear`, plus `custom.fit` (Slim Fit…), `custom.fabric`, `custom.occasion` (Business Wear…). Sizes/colours come from product options named `Size` and `Color`/`Colour`. If none of these are set, the category is inferred from the product's Shopify standard category → collections → product type → tags → title/handle keywords (e.g. product type `Shirt`/`Trousers`/`Blazer`/`Coat`, a `Shirts` collection, or a title like "Casual Linen Shirt" — bare "shirt" defaults to Formal Shirts unless "casual" appears) else it shows under New Arrivals until filed. Waistcoats file under Suits (no standalone waistcoat collection).
6. **Local env**: set `SHOPIFY_STORE_DOMAIN`, `SHOPIFY_STOREFRONT_ACCESS_TOKEN`, `SHOPIFY_STOREFRONT_API_VERSION` (a currently supported version, e.g. `2026-10`) in `.env.local`. Restart `npm run dev` and verify products/prices/variants match Shopify admin.
7. **Production**: add the same vars in Vercel (Project → Settings → Environment Variables). Never commit `.env.local`; never expose the token client-side — all Shopify calls happen in `lib/shopify/*` (server-only) and `/api/cart`, `/api/search`, `/api/products` route handlers.

Caching: product queries revalidate every 60s (`next: { revalidate: 60 }`), so Shopify edits appear within a minute. For instant updates, register webhooks (events `products/*`, `collections/*`) at `POST /api/shopify/webhook` with the `SHOPIFY_WEBHOOK_SECRET` shared secret — `app/api/shopify/webhook/route.ts` validates the HMAC and revalidates the storefront immediately.

### Customer accounts, Google sign-in and OTP

The storefront delegates all authentication to **Shopify's hosted customer login** using OAuth 2.0 + PKCE against the Customer Account API. It does not store passwords, create a local customer database, or use Shopify's legacy Storefront customer mutations. Existing Shopify customers and their orders remain intact.

**1. Enable new customer accounts in Shopify admin**

1. Go to **Settings → Customer accounts**.
2. Under **Accounts in online store and checkout**, choose **Customer accounts** (Shopify's new hosted accounts with passwordless email one-time codes and social sign-in) and **Save**.
3. Customers sign in on Shopify's hosted page with an email one-time code (6 digits) or Google. Existing customer profiles use the same email; new sign-ins create a customer profile in Shopify automatically.

**2. Enable Customer Account API access on the Headless channel**

1. In Shopify admin, under **Sales channels → Headless**, select your storefront.
2. Beside **Customer Account API**, click **Manage**.
3. Set the client type to **Confidential** (this app performs the token exchange on the server and keeps tokens in encrypted server-side cookies).
4. Copy the **Client ID** and **Client secret** into `SHOPIFY_CUSTOMER_ACCOUNT_CLIENT_ID` and `SHOPIFY_CUSTOMER_ACCOUNT_CLIENT_SECRET`.
5. Under **Permissions**, enable the customer access scopes used by the dashboard: **customers read/write** (`customer_read_customers`, `customer_write_customers` — profile, addresses, default address) and **orders read** (`customer_read_orders` — order history, details, fulfilment/tracking). Save.
6. Under **Application setup**, register the redirect URLs below. Shopify requires **HTTPS** and rejects `http://` and `localhost`.

**3. Register callback and logout URLs**

Use your production storefront origin (for example `https://royson.example`):

| Shopify field | Value | Matching env var |
| --- | --- | --- |
| Callback URL(s) | `https://<storefront-domain>/api/auth/callback` | `SHOPIFY_CUSTOMER_ACCOUNT_REDIRECT_URI` (optional; defaults to `${NEXT_PUBLIC_SITE_URL}/api/auth/callback`) |
| Logout URL | `https://<storefront-domain>/account?logged_out=1` | `SHOPIFY_CUSTOMER_ACCOUNT_POST_LOGOUT_REDIRECT_URI` (optional; same default) |

Set `NEXT_PUBLIC_SITE_URL=https://<storefront-domain>` and generate a `CUSTOMER_SESSION_SECRET`. The default OAuth scope is `openid email customer-account-api:full`; optionally set `SHOPIFY_CUSTOMER_ACCOUNT_REGION_COUNTRY` (e.g. `IN`) for market-aware sign-in and `SHOPIFY_CUSTOMER_ACCOUNT_LOCALE` (default `en`).

**Local OAuth testing:** because Shopify rejects non-HTTPS callback URLs, expose your local server through an HTTPS tunnel (for example `ngrok http 3000`), register the tunnel's `https://<tunnel>/api/auth/callback` and `https://<tunnel>/account?logged_out=1` in Shopify, and run locally with `NEXT_PUBLIC_SITE_URL=https://<tunnel>` (plus matching `SHOPIFY_CUSTOMER_ACCOUNT_REDIRECT_URI` / `SHOPIFY_CUSTOMER_ACCOUNT_POST_LOGOUT_REDIRECT_URI` if you want to keep localhost as the default). Normal HTTP `http://localhost:3000` cannot complete the OAuth callback.

**4. Connect Google sign-in (optional, via Shopify native handling)**

Google sign-in is configured entirely in Shopify admin + Google Cloud Console — no Google OAuth code or credentials live in this repo:

1. In Shopify admin, go to **Settings → Customer accounts → Authentication → Manage**, then click **Connect** next to **Google** and keep the **Sign in with Google** page open.
2. In [Google Cloud Console](https://console.cloud.google.com/), create or select a project and configure the OAuth consent screen (External audience; add your homepage, privacy policy and terms links).
3. Create an OAuth client of type **Web application**.
4. Copy the **Authorized JavaScript origins** and **Authorized redirect URIs** shown on Shopify's **Sign in with Google** page into the corresponding fields in Google Cloud Console — use the exact values Shopify displays (do not paste this app's `/api/auth/callback` URL here).
5. Copy the Google **Client ID** and **Client secret** into the **Sign in with Google** page in Shopify admin and **Save**.
6. In Google Cloud Console, publish the app (**Audience → Publish app**).

Customers can then choose **Continue with Google** or email one-time code on Shopify's hosted login page. This app only receives the resulting OIDC authorization code and verifies the ID token (signature via JWKS, issuer, audience, nonce, expiry).

**5. Admin responsibilities**

Manage customers, orders, fulfilment, refunds, tracking numbers, payment capture and product data in **Shopify Admin only**. This repository intentionally has no separate admin dashboard, no local customer database and no order store. Storefront dashboard pages read live data from the Customer Account API using the signed-in customer's access token, and updates (profile, addresses) are written back to Shopify. Tracking information is shown only when Shopify provides real fulfilment/tracking data; no fictional tracking events or delivery estimates are generated.

### Contact page, Resend and rate limiting

`/contact` validates submissions and sends them through `app/api/contact/route.ts`:

**Resend (email delivery)**

1. Create a [Resend](https://resend.com/) account and API key.
2. Verify your sending domain in Resend (DNS records) so it can send from your address.
3. Set in `.env.local` / Vercel:
   - `RESEND_API_KEY` — Resend API key (server-only).
   - `CONTACT_FROM_EMAIL` — verified sender, e.g. `ROYSON <hello@yourdomain.com>`.
   - `CONTACT_TO_EMAIL` — business inbox that receives enquiries.
4. The server calls Resend's email API directly with the customer's address as `Reply-To`. The form shows success **only after Resend accepts the message**; provider errors are surfaced without exposing details.

**Upstash Redis (persistent serverless rate limiting)**

The endpoint limits submissions per client IP (5 per 15 minutes) and per email address (3 per 15 minutes), plus a signed timing token, honeypot, same-origin check and server-side validation.

1. Create a Redis database at [Upstash](https://upstash.com/).
2. Set `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN`.
3. If Upstash is not configured, an in-memory per-instance limiter is used so the form still works; if Upstash is configured but unreachable, `/api/contact` fails closed with HTTP 503 and does not send.

`CUSTOMER_SESSION_SECRET` is also required to sign the contact form's timing token.

**Optional public business details**

The Contact page and footer display only configured, valid values; blank variables stay hidden (no invented placeholders): `CONTACT_BUSINESS_EMAIL`, `CONTACT_PHONE`, `CONTACT_WHATSAPP_URL` (must be `https://`), `CONTACT_ADDRESS`, `CONTACT_HOURS`.

## Add a product → it appears automatically

1. Shopify admin → Products → Add product: title, description, price, images, variants (options named `Size` / `Color` read as size/colour on the page).
2. Status **Active** + publish to the **Headless** sales channel.
3. (Optional, only to control placement) add it to a Shopify collection named e.g. `Suits`, set product type, or tag it `suits` — see "Product data hygiene" above. Unfiled products appear under New Arrivals/home/search in the meantime; nothing has to be edited or redeployed in this repo.
4. It is live on the storefront within ~60s (instantly with the webhook above), including its own `/products/<handle>` page (rendered on demand — no rebuild) and the sitemap.

## Checkout, buyer identity & Razorpay

There is **no custom payment code**. The bag drawer calls Shopify's Cart API (`cartCreate`, `cartLinesAdd/Update/Remove`, `cartDiscountCodesUpdate` via `app/api/cart`), then "Secure Checkout" redirects to the cart's Shopify `checkoutUrl`. Your existing Razorpay configuration inside Shopify continues to handle payment, taxes, shipping and order management. Guest checkout is unchanged.

For signed-in customers, `app/api/cart/route.ts` uses Shopify's documented buyer-identity options server-side:

1. **Cart buyer identity (primary):** the Customer Account API access token from the encrypted session is attached to the cart with `cartBuyerIdentityUpdate` (`buyerIdentity.customerAccessToken`), so Shopify's `checkoutUrl` authorizes the checkout for that customer.
2. **Silent SSO fallback:** if updating buyer identity fails or no token is available, the checkout URL for an authenticated session gets `sso=silent` appended. Guest checkouts never receive `sso`.

The browser never receives tokens — only the final `checkoutUrl`.

⚠️ **Before launch, test Razorpay end-to-end on the live headless checkout** (place a real/test order through Shopify's hosted checkout and confirm Razorpay appears, payment succeeds, and the order lands in Shopify and in `/account/orders`). Do not claim Razorpay works until you've verified it on your store.

## Customer account dashboard, security & wishlist

Routes:

| Route | Purpose |
| --- | --- |
| `/account` | Hosted sign-in prompt when signed out; overview (profile, recent orders, default address) when signed in |
| `/account/orders`, `/account/orders/[id]` | Order history and order detail with line items, totals and fulfilment/tracking data from Shopify |
| `/account/tracking` | Shipment/tracking overview across orders, real Shopify data only |
| `/account/profile` | View/update supported profile fields (name, phone) |
| `/account/addresses` | Address book: create, edit, delete, set default |
| `/wishlist` | Guest wishlist stored in this browser only (not synced to Shopify) |

Supporting API routes: `/api/auth/{login,callback,logout,renew,session,csrf}`, `/api/account/{profile,addresses,addresses/[id]}`, `/api/contact`.

Security model:

- **OAuth 2.0 + PKCE + state + nonce** via Shopify's OIDC discovery. The OAuth transaction is stored in a short-lived encrypted cookie scoped to `/api/auth`; ID tokens are verified against Shopify's JWKS (signature, issuer, audience, nonce, expiry).
- **Sessions** live only in AES-256-GCM encrypted, `HttpOnly`, `SameSite=Lax` cookies (`royson_session` plus `_1`–`_3` chunks), marked `Secure` on HTTPS origins. The browser never sees raw access/refresh/ID tokens, and no tokens are stored in `localStorage` or `sessionStorage`.
- **Refresh** happens server-side via `/api/auth/renew` and `proxy.ts`; expired or invalid sessions are cleaned up and redirected to sign in.
- **CSRF:** authenticated mutations require a double-submit token (`royson_csrf` cookie + request header/field) and same-origin checks. Logout is POST-only and then ends Shopify's hosted session via the OIDC end-session endpoint.
- **Ownership:** every Customer Account API request is scoped to the signed-in session's token. The browser never supplies a customer ID; Shopify enforces order/address ownership.
- **Caching/indexing:** `/account*`, `/api/account/*`, `/api/auth/*` and `/api/contact` send `Cache-Control: private, no-store` and `X-Robots-Tag: noindex, nofollow, noarchive`; `/api/cart` and `/contact` are no-store.

Wishlist is guest-only browser storage (`royson-wishlist-v1`); it works without login and is deliberately not presented as synced to Shopify. Cart lines are stored in the browser keyed to the Shopify cart.

## Structure

```
app/                    routes: home, collections/[slug], products/[handle], occasion/[slug],
                        search, account, account/{orders,orders/[id],tracking,profile,addresses},
                        wishlist, cart, contact, about/shipping/returns/size-guide/privacy/terms,
                        api/{auth,account,cart,contact,products,search,shopify/webhook},
                        sitemap, robots
components/             layout (Header/Footer), products, collections, cart, search, contact,
                        account (login, shell, overview, profile, addresses, fulfilment),
                        providers (StoreProvider), ui (Reveal/Parallax, InfoPage)
lib/auth/               OAuth config, PKCE/state/nonce, OIDC discovery, token exchange/refresh,
                        encrypted session cookies, CSRF helpers
lib/account/            server-only Customer Account API client, API helpers, validation,
                        formatting, countries, client-safe error parsing
lib/contact/            contact config, validation, timing token, email, rate limiting
lib/http/               client IP extraction
lib/validation/         shared sanitizers/validators
lib/shopify/            server-only Storefront client + cart mutations
lib/commerce/           data layer: getProducts/getProduct/search (Shopify only)
lib/site.ts             brand + design tokens + APPROVED_COLLECTIONS allow-list
data/demo.ts            occasion labels only (no sample products)
types/                  shared commerce and account DTO types
proxy.ts                session refresh/cleanup + CSRF seeding for account pages
tests/run.mjs           dependency-free tests for auth/contact/account pure modules
```

Design tokens (colours, fonts, spacing) live in `app/globals.css` (`@theme`) and `lib/site.ts` — change the brand name/logo/palette there. Palette: White `#FFFFFF`, Ivory `#F7F6F2`, Charcoal `#191919`, Warm Stone `#D6CFC4`, Deep Navy `#1C2836`. Typography: Inter (UI) + Playfair Display (editorial headings).

## Local checks

```bash
npm test             # compiles and runs tests/run.mjs (no network/credentials needed)
npx tsc --noEmit     # TypeScript check
npm run lint         # ESLint
npm run build        # production build
```

Tests cover pure/non-network logic (session crypto, OAuth ID-token verification and token exchange, contact validation/token/email/rate limiting, account validation/formatting/constants, shared validation). Live provider calls (Shopify OAuth, Google, Resend, Upstash, Razorpay) require real credentials and must be verified manually against your store/staging environment.

## Deploy (GitHub → Vercel)

```bash
git add -A && git commit -m "ROYSON storefront"
git remote add origin <your-github-repo-url> && git push -u origin main
```

Import the repo in Vercel and set the environment variables from `.env.example` (at minimum `NEXT_PUBLIC_SITE_URL=https://<your-domain>`, the Shopify Storefront vars, Customer Account client credentials + `CUSTOMER_SESSION_SECRET` if accounts are live, and Resend + Upstash + contact vars if `/contact` should send). To preview without touching your live store/DNS: use the `*.vercel.app` URL first, register its callback/logout URLs in Shopify (or set the explicit override env vars to the preview URL), test checkout/Razorpay there, and only repoint DNS to Vercel once approved. Run `npm run build` locally before pushing.

**Vercel preview note:** Shopify callback/logout URLs are exact HTTPS matches, so each preview domain you want to test sign-in on must be registered in Shopify admin (or use a stable staging domain/tunnel).

## Pre-launch testing checklist

### Customer accounts & dashboard (needs Shopify + Customer Account API credentials)

- [ ] Customer accounts enabled in Shopify; Headless Customer Account API client is **Confidential**; permissions include customer read/write and order read.
- [ ] Callback URL (`/api/auth/callback`) and Logout URL (`/account?logged_out=1` or override) registered in Shopify and match env vars exactly.
- [ ] `/account` → **Sign in** redirects to Shopify's hosted login (no local password form).
- [ ] **Email one-time code** sign-in works and creates/links the Shopify customer.
- [ ] **Continue with Google** appears after Google is connected in Shopify admin; sign-in creates/links the customer.
- [ ] `/account` overview shows the customer's real profile, recent orders and default address; no raw tokens appear in browser storage/network.
- [ ] `/account/orders` and `/account/orders/[id]` match Shopify Admin orders, totals and statuses; another customer's numeric order ID is not accessible.
- [ ] `/account/tracking` shows tracking only for orders where Shopify has real fulfilment/tracking data.
- [ ] `/account/profile` updates name/phone in Shopify Admin.
- [ ] `/account/addresses` creates, edits, deletes and sets default address; fields persist correctly (including cleared optional fields) in Shopify Admin.
- [ ] Logout ends the session, clears cookies, redirects to `?logged_out=1`, and protected pages require sign-in again.
- [ ] Session refresh/renew works after access-token expiry without forcing re-login (or re-authenticates cleanly).
- [ ] Cookies are `HttpOnly`, `Secure` (HTTPS), `SameSite=Lax`; cross-site API requests/CSRF-missing mutations are rejected.

### Checkout, buyer identity & Razorpay

- [ ] Guest add-to-cart → checkout opens Shopify checkout **without** `sso`; Razorpay test payment completes and order lands in Shopify Admin.
- [ ] Signed-in add-to-cart → checkout pre-fills the customer identity / buyer identity attaches server-side; fallback `sso=silent` only for authenticated sessions if buyer identity update fails.
- [ ] Completed order appears under that customer's `/account/orders`.
- [ ] Cart updates/removal/discount codes and existing commerce pages still work after the changes.

### Contact page & delivery

- [ ] `RESEND_API_KEY`, `CONTACT_FROM_EMAIL` (domain verified in Resend), `CONTACT_TO_EMAIL`, `CUSTOMER_SESSION_SECRET` set; `/contact` submission delivers to `CONTACT_TO_EMAIL` with customer's address as Reply-To.
- [ ] Success message appears only after Resend accepts; invalid input and simulated provider failure show errors.
- [ ] Rate limiting works with Upstash (5/IP and 3/email per 15 min); without Upstash, per-instance in-memory limits apply, and a configured-but-unreachable Upstash returns 503 rather than sending.
- [ ] Honeypot/timing/same-origin protections reject automated or too-fast submissions.
- [ ] Only configured public business details appear on `/contact` and footer; unset fields are hidden.

### General storefront

Navigation & mega-menus · all collection pages & filters/sorting · PDP variant→price/stock, gallery zoom · search (overlay + `/search`) · wishlist persistence (browser-only) · add/update/remove cart · cart persistence across refresh · Shopify connectivity & inventory · mobile layouts · keyboard/axe basics · SEO metadata, sitemap, robots · production build.
