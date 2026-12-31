#!/usr/bin/env node
// Local-only Shopify diagnostic: `npm run shopify:check`
// Checks env presence (never values), domain shape, Storefront API
// connectivity + auth, product count + categorisation, and Cart API
// readiness (creates an EMPTY cart — no order, no line items).
// Exit 0 = connected and authenticated. Exit 1 = problem found (details printed).
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

// Load .env.local / .env without overriding real environment variables.
function loadEnvFile(file) {
  const p = path.join(root, file);
  if (!fs.existsSync(p)) return;
  for (const line of fs.readFileSync(p, "utf8").split(/\r?\n/)) {
    const m = line.match(/^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$/);
    if (!m) continue;
    const [, key, raw] = m;
    if (key in process.env && process.env[key]) continue;
    let value = raw.trim();
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) value = value.slice(1, -1);
    process.env[key] = value;
  }
}
loadEnvFile(".env.local");
loadEnvFile(".env");

let failed = false;
const ok = (msg) => console.log(`  ✓ ${msg}`);
const bad = (msg) => { failed = true; console.log(`  ✗ ${msg}`); };
const warn = (msg) => console.log(`  ! ${msg}`);

// --- Mirrors lib/commerce/category.ts tier order (keep in sync) -----------
const words = (s) => ` ${(s || "").toLowerCase().replace(/&/g, " and ").replace(/[^a-z0-9]+/g, " ").replace(/\s+/g, " ").trim()} `;
function matchText(raw) {
  const t = words(raw);
  if (!t.trim()) return null;
  if (/\b(waistcoats?|vests?)\b/.test(t)) return "suits";
  if (/\bsport\s+coats?\b/.test(t)) return "blazers";
  if (/\bshackets?\b/.test(t)) return "coats-outerwear";
  if (/\bblazers?\b/.test(t)) return "blazers";
  if (/\bchinos?\b/.test(t)) return "chinos";
  if (/\b(tuxedos?|pant\s+suits?|two\s+piece\s+suits?|three\s+piece\s+suits?|[23]\s+piece\s+suits?)\b/.test(t)) return "suits";
  if (/\bsuits?\b/.test(t)) return "suits";
  if (/\b(trousers?|pants?|slacks?)\b/.test(t)) return "pants";
  if (/\b(formal|dress|business)\s+shirts?\b/.test(t)) return "formal-shirts";
  if (/\bcasual\s+shirts?\b/.test(t)) return "casual-shirts";
  if (/\b(t\s+shirts?|tshirts?|tees?)\b/.test(t)) return "casual-shirts";
  if (/\b(overcoats?|trench\s+coats?|coats?|outerwear|jackets?)\b/.test(t)) return "coats-outerwear";
  if (/\bshirts?\b/.test(t)) return "generic-shirt";
  return null;
}
function classify(p) {
  const tiers = [
    [p.metafieldCategory || ""],
    [p.productType || ""],
    [p.categoryName || ""],
    (p.collections || []).flatMap((c) => [c.handle || "", c.title || ""]),
    p.tags || [],
  ];
  let generic = false;
  for (const tier of tiers) for (const src of tier) {
    const hit = matchText(src);
    if (hit === "generic-shirt") generic = true;
    else if (hit) return hit;
  }
  const titleHit = matchText(`${p.title || ""} ${(p.handle || "").replace(/-/g, " ")}`);
  if (titleHit && titleHit !== "generic-shirt") return titleHit;
  if (titleHit === "generic-shirt") generic = true;
  if (generic) return /\bcasual\b/.test(words([...tiers.flat(), p.title].join(" "))) ? "casual-shirts" : "formal-shirts";
  return "new-arrivals";
}

// --- Checks -----------------------------------------------------------------
console.log("ROYSON Shopify diagnostic");
console.log("Environment:");
const domainRaw = process.env.SHOPIFY_STORE_DOMAIN || "";
const token = process.env.SHOPIFY_STOREFRONT_ACCESS_TOKEN || "";
const version = process.env.SHOPIFY_STOREFRONT_API_VERSION || "2026-10";
const domain = domainRaw.trim().replace(/^https?:\/\//i, "").split("/")[0].toLowerCase();
if (!domain) bad("SHOPIFY_STORE_DOMAIN is missing — set it in .env.local (local) and Netlify (production).");
else if (!domain.endsWith(".myshopify.com")) bad(`SHOPIFY_STORE_DOMAIN "${domain}" is not a myshopify.com domain — use your verified myshopify.com domain (Shopify Admin → Settings → Domains), not roysontailors.com.`);
else ok(`SHOPIFY_STORE_DOMAIN set (${domain})`);
if (!token) bad("SHOPIFY_STOREFRONT_ACCESS_TOKEN is missing — create/find it via Headless channel → your storefront → API access.");
else ok("SHOPIFY_STOREFRONT_ACCESS_TOKEN is set (value hidden)");
ok(`SHOPIFY_STOREFRONT_API_VERSION = ${version}`);
if (!process.env.NEXT_PUBLIC_SITE_URL) warn("NEXT_PUBLIC_SITE_URL is not set (defaults to http://localhost:3000) — set https://royson-ecommerce.netlify.app in production.");
else ok(`NEXT_PUBLIC_SITE_URL = ${process.env.NEXT_PUBLIC_SITE_URL.replace(/\/$/, "")}`);
if (failed) { console.log("\nFix the variables above (see SHOPIFY_SETUP.md), then re-run: npm run shopify:check"); process.exit(1); }

const endpoint = `https://${domain}/api/${version}/graphql.json`;
async function gql(query, variables = {}) {
  const res = await fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Shopify-Storefront-Access-Token": token },
    body: JSON.stringify({ query, variables }),
  });
  const json = await res.json().catch(() => null);
  if (!res.ok) throw new Error(`HTTP ${res.status}${res.status === 401 || res.status === 403 ? " — access token rejected (check it belongs to this store's Headless channel)" : ""}`);
  if (json?.errors?.length) throw new Error(`GraphQL: ${json.errors.map((e) => e.message).join("; ")}`);
  return json.data;
}

console.log("Storefront API:");
let products = [];
try {
  let cursor = null;
  for (let page = 0; page < 50; page++) {
    const data = await gql(
      `query($cursor:String){ products(first:100, after:$cursor, sortKey:CREATED_AT, reverse:true){
         pageInfo{ hasNextPage endCursor }
         edges{ node{ id handle title productType tags category{ name }
           collections(first:20){ edges{ node{ handle title } } }
           metafields(identifiers:[{namespace:"custom",key:"category"}]){ key value }
           variants(first:100){ pageInfo{ hasNextPage } edges{ node{ id availableForSale price{ amount } } } }
         } } } }`,
      { cursor },
    );
    for (const e of data.products.edges) {
      const n = e.node;
      products.push({
        ...n,
        categoryName: n.category?.name || "",
        collections: (n.collections?.edges || []).map((c) => c.node),
        metafieldCategory: n.metafields?.find((m) => m?.key === "category")?.value || "",
        variantCount: n.variants?.edges?.length || 0,
        variantsTruncated: Boolean(n.variants?.pageInfo?.hasNextPage),
      });
    }
    if (!data.products.pageInfo.hasNextPage) break;
    cursor = data.products.pageInfo.endCursor;
  }
  ok(`Connected to ${domain} (API ${version}) — authentication works`);
} catch (err) {
  bad(String(err.message || err));
  console.log("\nShopify is unreachable or misconfigured. Check domain/token/permissions, then re-run: npm run shopify:check");
  process.exit(1);
}

console.log("Catalogue:");
if (!products.length) {
  warn("0 products are accessible via the Storefront API.");
  warn("Usual causes: products not yet created, status is Draft, or the product is not published to the Headless sales channel (Shopify Admin → product → Publishing → Headless).");
} else {
  ok(`${products.length} accessible product(s)`);
  const counts = {};
  for (const p of products) { const c = classify(p); counts[c] = (counts[c] || 0) + 1; p._category = c; }
  for (const [slug] of [["suits","Suits"],["formal-shirts","Formal shirts"],["casual-shirts","Casual shirts"],["pants","Pants"],["chinos","Chinos"],["blazers","Blazers"],["coats-outerwear","Coats & outerwear"],["new-arrivals","New arrivals (unmatched)"]]) {
    console.log(`    ${slug.padEnd(18)} ${counts[slug] || 0}`);
  }
  const shirts = (counts["formal-shirts"] || 0) + (counts["casual-shirts"] || 0);
  console.log(`    suits=${counts.suits || 0} shirts=${shirts} pants=${counts.pants || 0} coats=${counts["coats-outerwear"] || 0}`);
  const truncated = products.filter((p) => p.variantsTruncated);
  if (truncated.length) warn(`${truncated.length} product(s) have >100 variants (site paginates them automatically)`);
  const unfiled = products.filter((p) => p._category === "new-arrivals");
  if (unfiled.length) warn(`Unmatched (shown under New Arrivals): ${unfiled.map((p) => p.title).slice(0, 5).join(", ")}${unfiled.length > 5 ? "…" : ""} — set Product Type/title/tags in Shopify to file them.`);
}

console.log("Cart API:");
try {
  // Empty cart only — creates no order and adds no line items.
  const data = await gql(`mutation{ cartCreate(input:{}){ cart{ id checkoutUrl } userErrors{ message } } }`);
  const errs = data.cartCreate.userErrors || [];
  if (errs.length) bad(`cartCreate userErrors: ${errs.map((e) => e.message).join("; ")}`);
  else if (data.cartCreate.cart?.checkoutUrl) ok("Cart API ready (empty cartCreate returned a Shopify checkoutUrl)");
  else bad("cartCreate returned no cart/checkoutUrl");
} catch (err) {
  bad(String(err.message || err));
}

console.log(failed ? "\nRESULT: PROBLEMS FOUND — see above / SHOPIFY_SETUP.md" : "\nRESULT: Shopify connection healthy" + (products.length ? "" : " (but catalogue is empty — publish products to the Headless channel)"));
process.exit(failed ? 1 : 0);
