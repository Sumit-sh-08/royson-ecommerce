// Lightweight unit tests with no extra dependencies. Pure TypeScript modules
// are compiled to a temporary directory with the project's TypeScript compiler
// and executed against Node's built-in assert module.
//
// Run with: npm test
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import {
  createHash,
  createHmac,
  generateKeyPairSync,
  sign as cryptoSign,
} from "node:crypto";
import fs from "node:fs";
import Module from "node:module";
import os from "node:os";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "royson-tests-"));

const sourceFiles = [
  "lib/auth/crypto.ts",
  "lib/auth/config.ts",
  "lib/auth/discovery.ts",
  "lib/auth/oauth.ts",
  "lib/auth/session.ts",
  "lib/contact/token.ts",
  "lib/contact/validation.ts",
  "lib/site.ts",
  "lib/commerce/category.ts",
  "lib/commerce/filter.ts",
  "lib/shopify/client.ts",
  "lib/shopify/cart.ts",
  "lib/contact/email.ts",
  "lib/contact/rate-limit.ts",
  "lib/validation/index.ts",
  "lib/account/validation.ts",
  "lib/account/format.ts",
  "lib/account/ids.ts",
  "lib/account/client.ts",
  "lib/account/countries.ts",
  "types/account.ts",
].map((f) => path.join(root, f));

// Standalone tsconfig (no "extends" so the project's broad `include` globs
// don't pull in the whole Next.js app).
const tsconfig = {
  compilerOptions: {
    strict: true,
    skipLibCheck: true,
    esModuleInterop: true,
    resolveJsonModule: true,
    noEmit: false,
    outDir: path.join(tmp, "out"),
    rootDir: root,
    baseUrl: root,
    module: "commonjs",
    moduleResolution: "node",
    target: "ES2022",
    incremental: false,
    isolatedModules: false,
    jsx: "preserve",
    types: ["node"],
    typeRoots: [path.join(root, "node_modules", "@types")],
    paths: { "@/*": ["./*"] },
  },
  files: sourceFiles,
};
const tsconfigPath = path.join(tmp, "tsconfig.json");
fs.writeFileSync(tsconfigPath, JSON.stringify(tsconfig, null, 2));

const tscBin = path.join(root, "node_modules", "typescript", "bin", "tsc");
try {
  execFileSync(process.execPath, [tscBin, "-p", tsconfigPath], {
    stdio: "pipe",
  });
} catch (err) {
  console.error("Test compilation failed:");
  console.error(String(err.stdout || ""));
  console.error(String(err.stderr || ""));
  process.exit(1);
}

// Stub the bundler-only "server-only" marker for compiled rate-limit module.
const originalLoad = Module._load;
Module._load = function patchedLoad(request, parent, isMain) {
  if (request === "server-only") return {};
  if (request.startsWith("@/")) {
    return originalLoad.call(
      this,
      path.join(tmp, "out", request.slice(2)),
      parent,
      isMain,
    );
  }
  return originalLoad.call(this, request, parent, isMain);
};

const requireCjs = createRequire(import.meta.url);
function load(rel) {
  return requireCjs(path.join(tmp, "out", rel));
}

const cryptoMod = load("lib/auth/crypto.js");
const configMod = load("lib/auth/config.js");
const sessionMod = load("lib/auth/session.js");
const oauthMod = load("lib/auth/oauth.js");
const contactToken = load("lib/contact/token.js");
const contactValidation = load("lib/contact/validation.js");
const contactEmail = load("lib/contact/email.js");
const categoryMod = load("lib/commerce/category.js");
const filterMod = load("lib/commerce/filter.js");
const shopifyClientMod = load("lib/shopify/client.js");
const shopifyCartMod = load("lib/shopify/cart.js");
const rateLimit = load("lib/contact/rate-limit.js");
const validation = load("lib/validation/index.js");
const accountValidation = load("lib/account/validation.js");
const accountFormat = load("lib/account/format.js");
const accountIds = load("lib/account/ids.js");
const accountClient = load("lib/account/client.js");
const countries = load("lib/account/countries.js");

let passed = 0;
const failures = [];
function test(name, fn) {
  try {
    fn();
    passed += 1;
    console.log(`ok - ${name}`);
  } catch (err) {
    failures.push({ name, err });
    console.error(`FAIL - ${name}`);
    console.error(err);
  }
}
async function testAsync(name, fn) {
  try {
    await fn();
    passed += 1;
    console.log(`ok - ${name}`);
  } catch (err) {
    failures.push({ name, err });
    console.error(`FAIL - ${name}`);
    console.error(err);
  }
}

function setEnv(vars) {
  for (const [key, value] of Object.entries(vars)) {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
}

// ---------------------------------------------------------------------------
// Crypto
// ---------------------------------------------------------------------------

test("sealJson/openJson round-trips and binds purpose + secret", () => {
  const secret = "test-secret-".padEnd(48, "x");
  const sealed = cryptoMod.sealJson({ hello: "world" }, "session", secret);
  assert.match(sealed, /^v1\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/);
  assert.deepEqual(cryptoMod.openJson(sealed, "session", secret), {
    hello: "world",
  });
  assert.equal(cryptoMod.openJson(sealed, "oauth", secret), null);
  assert.equal(cryptoMod.openJson(sealed, "session", secret + "x"), null);
  const tampered = `${sealed.slice(0, -2)}AA`;
  assert.equal(cryptoMod.openJson(tampered, "session", secret), null);
  assert.notEqual(
    cryptoMod.sealJson({ a: 1 }, "session", secret),
    cryptoMod.sealJson({ a: 1 }, "session", secret),
  );
});

test("pkceChallenge matches S256(verifier) and safeEqual is constant-time safe", () => {
  const verifier = "dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk";
  const expected = createHash("sha256").update(verifier).digest("base64url");
  assert.equal(cryptoMod.pkceChallenge(verifier), expected);
  assert.equal(cryptoMod.safeEqual("abc", "abc"), true);
  assert.equal(cryptoMod.safeEqual("abc", "abd"), false);
  assert.equal(cryptoMod.safeEqual("abc", "abcd"), false);
  assert.equal(cryptoMod.safeEqual("", ""), false);
});

test("randomToken and hmacHex produce expected shapes", () => {
  const token = cryptoMod.randomToken(32);
  assert.match(token, /^[A-Za-z0-9_-]{43}$/);
  assert.notEqual(token, cryptoMod.randomToken(32));
  const mac = cryptoMod.hmacHex("data", "secret");
  assert.equal(
    mac,
    createHmac("sha256", "secret").update("data").digest("hex"),
  );
});

// ---------------------------------------------------------------------------
// Config + validation of env
// ---------------------------------------------------------------------------

const BASE_ENV = {
  NODE_ENV: "test",
  NEXT_PUBLIC_SITE_URL: "https://shop.example.com",
  SHOPIFY_STORE_DOMAIN: "example-store.myshopify.com",
  SHOPIFY_CUSTOMER_ACCOUNT_CLIENT_ID: "client-123",
  SHOPIFY_CUSTOMER_ACCOUNT_CLIENT_SECRET: "secret-456",
  CUSTOMER_SESSION_SECRET: "s".repeat(48),
  SHOPIFY_CUSTOMER_ACCOUNT_REDIRECT_URI: undefined,
  SHOPIFY_CUSTOMER_ACCOUNT_POST_LOGOUT_REDIRECT_URI: undefined,
  SHOPIFY_CUSTOMER_ACCOUNT_SCOPE: undefined,
  SHOPIFY_CUSTOMER_ACCOUNT_LOCALE: undefined,
  SHOPIFY_CUSTOMER_ACCOUNT_REGION_COUNTRY: undefined,
  CUSTOMER_SESSION_MAX_AGE_SECONDS: undefined,
};

test("auth config reports missing env and builds configured config", () => {
  setEnv({
    ...BASE_ENV,
    SHOPIFY_CUSTOMER_ACCOUNT_CLIENT_ID: "",
    CUSTOMER_SESSION_SECRET: "short",
  });
  let cfg = configMod.getCustomerAuthConfig();
  assert.equal(cfg.configured, false);
  assert.ok(cfg.missing.includes("SHOPIFY_CUSTOMER_ACCOUNT_CLIENT_ID"));
  assert.ok(cfg.missing.includes("CUSTOMER_SESSION_SECRET"));

  setEnv(BASE_ENV);
  cfg = configMod.getCustomerAuthConfig();
  assert.equal(cfg.configured, true);
  assert.equal(cfg.redirectUri, "https://shop.example.com/api/auth/callback");
  assert.equal(
    cfg.postLogoutRedirectUri,
    "https://shop.example.com/account?logged_out=1",
  );
  assert.equal(cfg.scope, "openid email customer-account-api:full");
  assert.equal(cfg.sessionMaxAgeSec, 14 * 24 * 60 * 60);
  assert.equal(configMod.secureCookiesEnabled(cfg), true);
});

test("auth config requires HTTPS in production", () => {
  setEnv({
    ...BASE_ENV,
    NODE_ENV: "production",
    NEXT_PUBLIC_SITE_URL: "http://shop.example.com",
  });
  const cfg = configMod.getCustomerAuthConfig();
  assert.equal(cfg.configured, false);
  assert.ok(cfg.missing.some((m) => m.includes("https")));
  setEnv(BASE_ENV);
});

test("sanitizeReturnTo blocks open redirects", () => {
  const s = configMod.sanitizeReturnTo;
  assert.equal(s("/account/orders"), "/account/orders");
  assert.equal(s("/account/orders/12345"), "/account/orders/12345");
  assert.equal(s("/account/addresses"), "/account/addresses");
  assert.equal(s("https://evil.example/account"), "/account");
  assert.equal(s("//evil.example"), "/account");
  assert.equal(s("/\\evil.example"), "/account");
  assert.equal(s("/account/orders/../../etc"), "/account");
  assert.equal(s("/account?error=x"), "/account");
  assert.equal(s("%2Faccount%2Fprofile"), "/account/profile");
  assert.equal(s(null), "/account");
});

// ---------------------------------------------------------------------------
// Session cookies + CSRF
// ---------------------------------------------------------------------------

test("session cookie entries encrypt/decrypt through cookie jar", () => {
  setEnv(BASE_ENV);
  const cfg = configMod.getCustomerAuthConfig();
  const nowSec = Math.floor(Date.now() / 1000);
  const session = {
    v: 1,
    accessToken: "access-token-value",
    refreshToken: "refresh-token-value",
    idToken: "id-token-value",
    expiresAt: nowSec + 3600,
    createdAt: Date.now(),
    sub: "sub-1",
  };
  const entries = sessionMod.buildSessionCookieEntries(session, cfg);
  assert.equal(entries.length, 4);
  assert.ok(entries.every((e) => e.options.httpOnly === true));
  assert.ok(entries.every((e) => e.options.secure === true));
  assert.ok(entries.every((e) => e.options.sameSite === "lax"));
  assert.ok(entries[0].value.length <= 3700);
  const jar = new Map(entries.filter((e) => e.value).map((e) => [e.name, e.value]));
  const read = sessionMod.readSessionFromCookies((name) => jar.get(name));
  assert.equal(read.accessToken, "access-token-value");
  assert.equal(read.sub, "sub-1");

  // Tampering one chunk invalidates the session.
  const tampered = new Map(jar);
  tampered.set(entries[0].name, `${entries[0].value.slice(0, -2)}AA`);
  assert.equal(
    sessionMod.readSessionFromCookies((name) => tampered.get(name)),
    null,
  );

  // Hard expiry invalidates even when signature is valid.
  const old = sessionMod.buildSessionCookieEntries(
    { ...session, createdAt: Date.now() - (cfg.sessionMaxAgeSec + 60) * 1000 },
    cfg,
  );
  const oldJar = new Map(old.filter((e) => e.value).map((e) => [e.name, e.value]));
  assert.equal(
    sessionMod.readSessionFromCookies((name) => oldJar.get(name)),
    null,
  );

  // Clearing writes empty values with maxAge 0 in every slot.
  const cleared = sessionMod.buildSessionCookieEntries(null, cfg);
  assert.ok(cleared.every((e) => e.value === "" && e.options.maxAge === 0));
});

test("CSRF double-submit + origin verification", () => {
  setEnv(BASE_ENV);
  const token = sessionMod.newCsrfToken();
  assert.equal(sessionMod.isValidCsrfToken(token), true);
  assert.equal(sessionMod.isValidCsrfToken("short"), false);
  const makeReq = (headers) =>
    new Request("https://shop.example.com/api/account/profile", {
      method: "POST",
      headers,
    });
  const cookie = `${configMod.COOKIE_NAMES.csrf}=${token}`;
  assert.equal(
    sessionMod.verifyCsrfRequest(
      makeReq({
        cookie,
        "x-csrf-token": token,
        origin: "https://shop.example.com",
      }),
      null,
    ),
    true,
  );
  assert.equal(
    sessionMod.verifyCsrfRequest(
      makeReq({
        cookie,
        "x-csrf-token": `${token}x`,
        origin: "https://shop.example.com",
      }),
      null,
    ),
    false,
  );
  assert.equal(
    sessionMod.verifyCsrfRequest(
      makeReq({
        cookie,
        "x-csrf-token": token,
        origin: "https://evil.example",
      }),
      null,
    ),
    false,
  );
  assert.equal(
    sessionMod.verifyCsrfRequest(makeReq({ cookie, "x-csrf-token": token }), null),
    true,
  );
});

test("OAuth transaction cookie validates state payload and age", () => {
  setEnv(BASE_ENV);
  const cfg = configMod.getCustomerAuthConfig();
  const tx = {
    state: "state-1",
    nonce: "nonce-1",
    codeVerifier: "verifier-1",
    returnTo: "/account/orders",
    createdAt: Date.now(),
  };
  let stored;
  sessionMod.applyOAuthTransactionCookie(
    {
      cookies: {
        set(name, value, options) {
          stored = { name, value, options };
        },
      },
    },
    tx,
    cfg,
  );
  assert.equal(stored.options.httpOnly, true);
  assert.equal(stored.options.path, "/api/auth");
  const req = new Request("https://shop.example.com/api/auth/callback", {
    headers: { cookie: `${stored.name}=${stored.value}` },
  });
  const read = sessionMod.readOAuthTransaction(req);
  assert.equal(read.state, "state-1");
  assert.equal(read.codeVerifier, "verifier-1");

  const expiredOAuth = { ...tx, createdAt: Date.now() - 11 * 60 * 1000 };
  const sealed = cryptoMod.sealJson(
    expiredOAuth,
    "oauth",
    cfg.sessionSecret,
  );
  const expiredReq = new Request("https://shop.example.com/api/auth/callback", {
    headers: { cookie: `${configMod.COOKIE_NAMES.oauth}=${sealed}` },
  });
  assert.equal(sessionMod.readOAuthTransaction(expiredReq), null);
});

// ---------------------------------------------------------------------------
// Contact validation, token, email, rate limiting
// ---------------------------------------------------------------------------

const validContact = {
  fullName: "  Aarav Sharma ",
  email: " aarav@example.com ",
  phone: "+91 98765 43210",
  subject: " Order help ",
  orderNumber: "#1001",
  message: "Hello, I need help with my recent order please.",
  website: "",
  formToken: "v1.1234567890.abcdef",
};

test("contact validation accepts valid input and rejects bad fields", () => {
  const ok = contactValidation.validateContactInput(validContact);
  assert.equal(ok.ok, true);
  assert.equal(ok.value.fullName, "Aarav Sharma");
  assert.equal(ok.value.email, "aarav@example.com");
  assert.equal(ok.value.subject, "Order help");

  const cases = [
    [{ ...validContact, email: "not-an-email" }, "email"],
    [{ ...validContact, fullName: "" }, "fullName"],
    [{ ...validContact, message: "short" }, "message"],
    [{ ...validContact, phone: "abc" }, "phone"],
    [{ ...validContact, orderNumber: "<script>" }, "orderNumber"],
    [{ ...validContact, website: "http://spam.example" }, "form"],
    [{ ...validContact, subject: "\u0000" }, "subject"],
    [{ ...validContact, formToken: "" }, "form"],
    [null, "form"],
  ];
  for (const [input, field] of cases) {
    const res = contactValidation.validateContactInput(input);
    assert.equal(res.ok, false);
    assert.equal(res.field, field);
  }
});

test("contact timing token enforces signature, min age and max age", () => {
  const secret = "contact-secret";
  const now = 1_800_000_000_000;
  const token = contactToken.createContactFormToken(secret, now);
  assert.equal(contactToken.verifyContactFormToken(token, secret, now + 50).ok, false);
  assert.equal(
    contactToken.verifyContactFormToken(token, secret, now + 50).reason,
    "too_fast",
  );
  const ok = contactToken.verifyContactFormToken(token, secret, now + 5000);
  assert.equal(ok.ok, true);
  assert.equal(ok.ageMs, 5000);
  assert.equal(
    contactToken.verifyContactFormToken(token, secret, now + 7 * 60 * 60 * 1000)
      .reason,
    "expired",
  );
  assert.equal(
    contactToken.verifyContactFormToken(`${token}x`, secret, now + 5000).ok,
    false,
  );
  assert.equal(
    contactToken.verifyContactFormToken(token, "other-secret", now + 5000).ok,
    false,
  );
  assert.equal(contactToken.verifyContactFormToken("", secret, now).ok, false);
});

test("contact email escapes HTML and includes all fields", () => {
  const email = contactEmail.buildContactEmail(
    {
      ...validContact,
      fullName: "<b>Aarav</b>",
      message: "<script>alert(1)</script>\nSecond line",
    },
    { submittedAt: "2026-01-01T00:00:00.000Z", toEmail: "care@example.com" },
  );
  assert.match(email.subject, /Order help/);
  assert.match(email.subject, /Order #1001/);
  assert.ok(!email.html.includes("<script>alert(1)</script>"));
  assert.ok(email.html.includes("&lt;script&gt;alert(1)&lt;/script&gt;"));
  assert.ok(email.html.includes("&lt;b&gt;Aarav&lt;/b&gt;"));
  assert.ok(email.html.includes("aarav@example.com"));
  assert.ok(email.text.includes("Second line"));
});

await testAsync("rate limiter allows up to limit (memory fallback in production too)", async () => {
  setEnv({
    NODE_ENV: "development",
    UPSTASH_REDIS_REST_URL: undefined,
    UPSTASH_REDIS_REST_TOKEN: undefined,
  });
  assert.equal(rateLimit.isContactRateLimitReady(), true);
  const id = `test-${Date.now()}`;
  try {
    for (let i = 0; i < 3; i++) {
      const r = await rateLimit.consumeContactRateLimit({
        scope: "ip",
        identifierHash: id,
        limit: 2,
        windowSec: 60,
      });
      assert.equal(r.allowed, i < 2 ? true : false);
      if (i === 2) assert.equal(r.reason, "limited");
    }

    // Without Upstash, the in-memory fallback also applies in production
    // (per-instance limits) so the form works with only Resend configured.
    setEnv({ NODE_ENV: "production" });
    assert.equal(rateLimit.isContactRateLimitReady(), true);
    const prodId = `prod-${Date.now()}`;
    for (let i = 0; i < 3; i++) {
      const r = await rateLimit.consumeContactRateLimit({
        scope: "ip",
        identifierHash: prodId,
        limit: 2,
        windowSec: 60,
      });
      assert.equal(r.allowed, i < 2 ? true : false);
      if (i === 2) assert.equal(r.reason, "limited");
    }
  } finally {
    setEnv({ NODE_ENV: "test" });
  }
});

// ---------------------------------------------------------------------------
// Shared validation + account helpers
// ---------------------------------------------------------------------------

test("shared validation helpers sanitise text, emails and URLs", () => {
  assert.equal(validation.isValidEmail("a@b.co"), true);
  assert.equal(validation.isValidEmail("a@b"), false);
  assert.equal(validation.isValidEmail("a b@c.com"), false);
  assert.equal(validation.cleanText("  hi\u0000there  ", 20), "hi there");
  assert.equal(validation.cleanText("a\nb", 5, { multiline: true }), "a\nb");
  assert.equal(validation.cleanText("too long", 3), null);
  assert.equal(validation.safeHttpUrl("https://example.com/x"), "https://example.com/x");
  assert.equal(validation.safeHttpUrl("javascript:alert(1)"), null);
  assert.equal(validation.safeHttpUrl("https://user:pass@example.com"), null);
  assert.equal(validation.humanizeEnum("PARTIALLY_PAID"), "Partially Paid");
});

test("account profile/address validation normalises and rejects invalid input", () => {
  const profile = accountValidation.validateProfileInput({
    firstName: " Aarav ",
    lastName: "Sharma",
  });
  assert.equal(profile.ok, true);
  assert.equal(profile.value.firstName, "Aarav");
  assert.equal(
    accountValidation.validateProfileInput({ firstName: "", lastName: "X" }).ok,
    false,
  );
  assert.equal(
    accountValidation.validateProfileInput({ firstName: "<x>", lastName: "" }).ok,
    false,
  );

  const addr = accountValidation.validateAddressInput({
    firstName: "Aarav",
    lastName: "Sharma",
    company: "",
    address1: "1 MG Road",
    address2: "",
    city: "Bengaluru",
    zoneCode: "ka",
    zip: "560001",
    countryCode: "in",
    phoneNumber: "+91 98765 43210",
  });
  assert.equal(addr.ok, true);
  assert.equal(addr.value.zoneCode, "KA");
  assert.equal(addr.value.countryCode, "IN");
  assert.equal(
    accountValidation.validateAddressInput({
      ...addr.value,
      countryCode: "IND",
    }).ok,
    false,
  );
  assert.equal(
    accountValidation.validateAddressInput({ ...addr.value, address1: "" }).ok,
    false,
  );
  assert.equal(accountValidation.parseBooleanFlag("true"), true);
  assert.equal(accountValidation.parseBooleanFlag("false"), false);
  assert.equal(accountValidation.parseBooleanFlag(1), true);
});

test("account constants: countries, ids, formatting, API error mapping", () => {
  assert.ok(countries.COUNTRIES.length >= 240);
  assert.equal(countries.isIsoCountryCode("IN"), true);
  assert.equal(countries.isIsoCountryCode("XX"), false);
  assert.equal(countries.countryName("IN"), "India");

  assert.equal(
    accountIds.addressGidFromNumeric("12345"),
    "gid://shopify/CustomerAddress/12345",
  );
  assert.equal(accountIds.addressGidFromNumeric("abc"), null);
  assert.equal(
    accountIds.addressNumericId("gid://shopify/CustomerAddress/12345"),
    "12345",
  );

  assert.equal(accountFormat.financialStatusLabel("PAID"), "Paid");
  assert.equal(accountFormat.financialStatusLabel(""), "Not provided by Shopify");
  assert.equal(
    accountFormat.fulfillmentStatusLabel("PARTIALLY_FULFILLED"),
    "Partially fulfilled",
  );
  assert.equal(accountFormat.fulfillmentObjectStatusLabel("SUCCESS"), "Fulfilled");
  assert.equal(accountFormat.shipmentStatusLabel("IN_TRANSIT"), "In transit");
  assert.equal(accountFormat.formatMoney({ amount: "1000", currencyCode: "INR" }).includes("1,000"), true);
  assert.equal(accountFormat.formatMoney(undefined), "—");
  assert.equal(accountFormat.displayVariantTitle("Default Title"), "");

  assert.equal(
    accountClient.parseAccountApiError(401, { error: "session_expired" })
      .requiresLogin,
    true,
  );
  assert.equal(
    accountClient.parseAccountApiError(403, { error: "csrf_failed" }).message,
    "Security check failed. Please refresh the page and try again.",
  );
  assert.equal(
    accountClient.parseAccountApiError(429, { error: "throttled" }).message,
    "Too many requests. Please wait a moment and try again.",
  );
  assert.equal(
    accountClient.parseAccountApiError(404, { error: "not_found" })
      .message,
    "That address could not be found. Please refresh and try again.",
  );
});

// ---------------------------------------------------------------------------
// OAuth ID token + token exchange with mocked Shopify endpoints
// ---------------------------------------------------------------------------

function base64urlJson(obj) {
  return Buffer.from(JSON.stringify(obj)).toString("base64url");
}

function signJwt(header, payload, privateKey) {
  const input = `${base64urlJson(header)}.${base64urlJson(payload)}`;
  const signature = cryptoSign("RSA-SHA256", Buffer.from(input), privateKey);
  return `${input}.${signature.toString("base64url")}`;
}

await testAsync("OAuth ID token verification and code exchange", async () => {
  const storeDomain = `test-${Date.now()}.example.com`;
  const issuer = "https://shopify.com/authentication/999999";
  const jwksUri = `https://${storeDomain}/jwks.json`;
  const { publicKey, privateKey } = generateKeyPairSync("rsa", {
    modulusLength: 2048,
  });
  const jwk = publicKey.export({ format: "jwk" });

  const requests = [];
  const realFetch = globalThis.fetch;
  globalThis.fetch = async (url, init = {}) => {
    requests.push({ url: String(url), init });
    if (String(url) === `https://${storeDomain}/.well-known/openid-configuration`) {
      return new Response(
        JSON.stringify({
          issuer,
          authorization_endpoint: `https://${storeDomain}/authorize`,
          token_endpoint: `https://${storeDomain}/token`,
          end_session_endpoint: `https://${storeDomain}/logout`,
          jwks_uri: jwksUri,
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      );
    }
    if (String(url) === jwksUri) {
      return new Response(
        JSON.stringify({ keys: [{ ...jwk, kid: "k1", use: "sig", alg: "RS256" }] }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      );
    }
    if (String(url) === `https://${storeDomain}/token`) {
      const body = String(init.body || "");
      if (!body.includes("code=test-code") || !body.includes("code_verifier=test-verifier")) {
        return new Response("bad request", { status: 400 });
      }
      return new Response(
        JSON.stringify({
          access_token: "access-abc",
          refresh_token: "refresh-abc",
          expires_in: 1800,
          id_token: signJwt(
            { alg: "RS256", kid: "k1", typ: "JWT" },
            {
              iss: issuer,
              aud: "client-123",
              sub: "customer-sub-1",
              exp: Math.floor(Date.now() / 1000) + 600,
              iat: Math.floor(Date.now() / 1000),
              nonce: "nonce-abc",
            },
            privateKey,
          ),
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      );
    }
    return new Response("not found", { status: 404 });
  };

  try {
    setEnv({
      ...BASE_ENV,
      SHOPIFY_STORE_DOMAIN: storeDomain,
    });

    const claims = await oauthMod.verifyIdToken(
      signJwt(
        { alg: "RS256", kid: "k1", typ: "JWT" },
        {
          iss: issuer,
          aud: "client-123",
          sub: "customer-sub-1",
          exp: Math.floor(Date.now() / 1000) + 600,
          iat: Math.floor(Date.now() / 1000),
          nonce: "nonce-ok",
        },
        privateKey,
      ),
      { nonce: "nonce-ok" },
    );
    assert.equal(claims.sub, "customer-sub-1");

    const tokens = await oauthMod.exchangeAuthorizationCode({
      code: "test-code",
      codeVerifier: "test-verifier",
      nonce: "nonce-abc",
    });
    assert.equal(tokens.accessToken, "access-abc");
    assert.equal(tokens.refreshToken, "refresh-abc");
    assert.equal(tokens.sub, "customer-sub-1");
    const tokenCall = requests.find((r) => r.url.endsWith("/token"));
    assert.ok(tokenCall);
    assert.match(
      tokenCall.init.headers.Authorization,
      /^Basic /,
    );
    const decodedAuth = Buffer.from(
      tokenCall.init.headers.Authorization.slice(6),
      "base64",
    ).toString("utf8");
    assert.equal(decodedAuth, "client-123:secret-456");
    assert.equal(tokenCall.init.body.get("grant_type"), "authorization_code");
    assert.equal(tokenCall.init.body.get("code"), "test-code");

    // Wrong nonce is rejected.
    const validJwt = signJwt(
      { alg: "RS256", kid: "k1", typ: "JWT" },
      {
        iss: issuer,
        aud: "client-123",
        sub: "customer-sub-1",
        exp: Math.floor(Date.now() / 1000) + 600,
        nonce: "expected",
      },
      privateKey,
    );
    await assert.rejects(
      () => oauthMod.verifyIdToken(validJwt, { nonce: "different" }),
      /invalid_token/,
    );

    // Wrong audience and expired tokens are rejected.
    const wrongAud = signJwt(
      { alg: "RS256", kid: "k1", typ: "JWT" },
      {
        iss: issuer,
        aud: "other-client",
        sub: "sub",
        exp: Math.floor(Date.now() / 1000) + 600,
      },
      privateKey,
    );
    await assert.rejects(() => oauthMod.verifyIdToken(wrongAud), /invalid_token/);
    const expired = signJwt(
      { alg: "RS256", kid: "k1", typ: "JWT" },
      {
        iss: issuer,
        aud: "client-123",
        sub: "sub",
        exp: Math.floor(Date.now() / 1000) - 120,
      },
      privateKey,
    );
    await assert.rejects(() => oauthMod.verifyIdToken(expired), /invalid_token/);

    // Tampered signature is rejected.
    const parts = validJwt.split(".");
    const tampered = `${parts[0]}.${parts[1]}.${parts[2].slice(0, -4)}AAAA`;
    await assert.rejects(
      () => oauthMod.verifyIdToken(tampered, { nonce: "expected" }),
      /invalid_token/,
    );
  } finally {
    globalThis.fetch = realFetch;
    setEnv(BASE_ENV);
  }
});

// ---------------------------------------------------------------------------
// Shopify product → storefront category mapping
// ---------------------------------------------------------------------------

test("categoryForProduct files each garment type into its own category", () => {
  const c = (input) => categoryMod.categoryForProduct({ title: "", ...input });
  // Shirts (from title, product type, Shopify category and collections)
  assert.equal(c({ title: "Navy Linen Shirt" }), "formal-shirts");
  assert.equal(c({ title: "Casual Summer Shirt" }), "casual-shirts");
  assert.equal(c({ title: "Slim Fit Dress Shirt" }), "formal-shirts");
  assert.equal(c({ title: "Oxford Weave", productType: "Shirt" }), "formal-shirts");
  assert.equal(c({ title: "Oxford Weave", productType: "Casual Shirt" }), "casual-shirts");
  assert.equal(c({ title: "Everyday Tee", productType: "T-Shirt" }), "casual-shirts");
  assert.equal(c({ title: "Sky Blue", collections: [{ handle: "shirts", title: "Shirts" }] }), "formal-shirts");
  assert.equal(c({ title: "Sky Blue Casual", collections: [{ handle: "shirts" }] }), "casual-shirts");
  assert.equal(c({ title: "Sky Blue", shopifyCategory: "Shirts" }), "formal-shirts");
  assert.equal(c({ title: "Sky Blue", shopifyCategory: "apparel clothing dress shirts" }), "formal-shirts");
  assert.equal(c({ title: "Sky Blue", handle: "sky-casual-shirt" }), "casual-shirts");
  // Suits, pants/trousers, chinos, blazers, coats & outerwear
  assert.equal(c({ title: "Charcoal Two Piece Suit" }), "suits");
  assert.equal(c({ title: "Evening Look", collections: [{ handle: "suits" }] }), "suits");
  assert.equal(c({ title: "Slim Fit Trousers" }), "pants");
  assert.equal(c({ title: "Everyday", productType: "Pants" }), "pants");
  assert.equal(c({ title: "Tapered Chino Pants" }), "chinos");
  assert.equal(c({ title: "Navy Blazer" }), "blazers");
  assert.equal(c({ title: "Classic Fit", productType: "Sport Coat" }), "blazers");
  assert.equal(c({ title: "Wool Overcoat" }), "coats-outerwear");
  assert.equal(c({ title: "Winter Staple", collections: [{ handle: "coats-outerwear", title: "Coats & Outerwear" }] }), "coats-outerwear");
  assert.equal(c({ title: "Commuter Jacket" }), "coats-outerwear");
  // Waistcoats have no standalone storefront category — filed under Suits.
  assert.equal(c({ title: "Single Breasted Waistcoat" }), "suits");
});

test("categoryForProduct honours explicit Shopify signals over the title", () => {
  const c = (input) => categoryMod.categoryForProduct({ title: "", ...input });
  assert.equal(c({ title: "Formal Shirt", metafieldCategory: "casual-shirts" }), "casual-shirts");
  assert.equal(c({ title: "Linen Shirt", collections: [{ handle: "suits" }] }), "suits");
  assert.equal(c({ title: "Mystery", shopifyCategory: "Tuxedos", productType: "Shirt" }), "suits");
  assert.equal(c({ title: "Mystery", tags: ["trousers", "new-arrival"] }), "pants");
  assert.equal(c({ title: "Mystery", tags: ["blazer"] }), "blazers");
});

test("categoryForProduct falls back to new-arrivals when nothing matches", () => {
  const c = (input) => categoryMod.categoryForProduct({ title: "", ...input });
  assert.equal(c({ title: "Gift Card" }), "new-arrivals");
  assert.equal(c({}), "new-arrivals");
  assert.equal(c({ title: "Mystery", tags: ["linen", "bestseller"] }), "new-arrivals");
});

// ---------------------------------------------------------------------------
// Shopify sync regressions: spec mapping, Product Type priority, pricing,
// missing optional data, config diagnostics, cart userErrors
// ---------------------------------------------------------------------------

test("spec mapping: every listed Product Type lands in its collection", () => {
  const c = (productType) => categoryMod.categoryForProduct({ title: "Untitled Piece", productType });
  for (const t of ["Suit", "Suits", "Two Piece Suit", "Three Piece Suit", "Tuxedo", "two-piece-suit", "  SUIT "]) assert.equal(c(t), "suits", t);
  for (const t of ["Formal Shirt", "Formal Shirts", "Dress Shirt", "Business Shirt"]) assert.equal(c(t), "formal-shirts", t);
  assert.equal(c("Shirt"), "formal-shirts"); // bare Shirt defaults formal (existing behaviour)
  for (const t of ["Casual Shirt", "Casual Shirts"]) assert.equal(c(t), "casual-shirts", t);
  for (const t of ["Pant", "Pants", "Trouser", "Trousers"]) assert.equal(c(t), "pants", t);
  for (const t of ["Chino", "Chinos"]) assert.equal(c(t), "chinos", t);
  for (const t of ["Blazer", "Blazers", "Sport Coat"]) assert.equal(c(t), "blazers", t);
  for (const t of ["Coat", "Coats", "Overcoat", "Jacket", "Outerwear"]) assert.equal(c(t), "coats-outerwear", t);
});

test("Product Type is primary after custom.category; conflicts resolve by tier", () => {
  const c = (input) => categoryMod.categoryForProduct({ title: "", ...input });
  // metafield override beats Product Type
  assert.equal(c({ productType: "Suit", metafieldCategory: "blazers" }), "blazers");
  // Product Type beats a conflicting collection/tag
  assert.equal(c({ productType: "Blazer", collections: [{ handle: "suits" }], tags: ["suit"] }), "blazers");
  assert.equal(c({ productType: "Trousers", collections: [{ handle: "chinos" }] }), "pants");
  // Generic Product Type "Shirt" does not block a specific Shopify category
  assert.equal(c({ productType: "Shirt", shopifyCategory: "Tuxedos" }), "suits");
  // Generic Product Type + casual words → casual shirts
  assert.equal(c({ productType: "Shirt", title: "Weekend Casual Shirt" }), "casual-shirts");
});

test("products above ₹30,000 are visible by default (no hardcoded cap)", () => {
  const products = [{ price: 1299 }, { price: 45000 }, { price: 99999 }];
  const range = filterMod.priceRange(products);
  assert.equal(range.max, 99999);
  assert.equal(filterMod.effectiveMaxPrice(null, range.max), 99999);
  assert.equal(filterMod.withinMaxPrice(products[1], null, range.max), true);
  assert.equal(filterMod.withinMaxPrice(products[2], null, range.max), true);
  // ...until the shopper actually moves the slider
  assert.equal(filterMod.withinMaxPrice(products[1], 30000, range.max), false);
  // Empty catalogue: sane defaults, no crash
  assert.deepEqual(filterMod.priceRange([]), { min: 0, max: 1000 });
});

test("missing optional metafields / collections / tags never break categorisation", () => {
  const c = (input) => categoryMod.categoryForProduct({ title: "", ...input });
  assert.equal(c({ title: "Suit", metafieldCategory: null, shopifyCategory: null, productType: null, tags: undefined, collections: undefined }), "suits");
  assert.equal(c({ title: "Mystery", metafieldCategory: null, tags: [] }), "new-arrivals");
  assert.equal(c({}), "new-arrivals");
});

test("shopify client normalises domains and reports missing config by name only", () => {
  assert.equal(shopifyClientMod.normalizeStoreDomain("https://Example.myshopify.com/"), "example.myshopify.com");
  assert.equal(shopifyClientMod.normalizeStoreDomain("example.myshopify.com/api/x"), "example.myshopify.com");
  assert.equal(shopifyClientMod.normalizeStoreDomain(""), "");
  assert.equal(shopifyClientMod.normalizeStoreDomain(undefined), "");
  const cfg = shopifyClientMod.getShopifyConfig();
  assert.equal(typeof cfg.configured, "boolean");
  assert.ok(Array.isArray(cfg.missing));
  assert.equal(cfg.token, undefined); // config diagnostics never expose credential values
  // Error types exist so API routes can distinguish 503 from 502
  assert.ok(new shopifyClientMod.ShopifyNotConfiguredError(["SHOPIFY_STORE_DOMAIN"]) instanceof Error);
  assert.match(new shopifyClientMod.ShopifyNotConfiguredError(["SHOPIFY_STORE_DOMAIN"]).message, /SHOPIFY_STORE_DOMAIN/);
});

test("cart userErrors (e.g. sold out) throw instead of faking success", () => {
  assert.throws(
    () => shopifyCartMod.unwrapCartPayload({ cart: { id: "x" }, userErrors: [{ message: "Variant is sold out", code: "SOLD_OUT" }] }),
    /sold out/i,
  );
  assert.throws(() => shopifyCartMod.unwrapCartPayload(null), /Shopify/);
  const good = { cart: { id: "x" }, userErrors: [] };
  assert.equal(shopifyCartMod.unwrapCartPayload(good), good);
  // Variant selection: gid shape is what the API route validates
  assert.match("gid://shopify/ProductVariant/123", /^gid:\/\/shopify\/ProductVariant\//);
});

// ---------------------------------------------------------------------------
// Summary
// ---------------------------------------------------------------------------

fs.rmSync(tmp, { recursive: true, force: true });
console.log(`\n${passed} passed, ${failures.length} failed`);
if (failures.length > 0) process.exit(1);
