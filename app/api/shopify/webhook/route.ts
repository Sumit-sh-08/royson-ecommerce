// Shopify product/collection webhooks → instant on-demand revalidation, so a
// product added or edited in Shopify admin appears immediately instead of
// waiting for the 60s ISR window. Register in Shopify: Settings →
// Notifications → Webhooks (events products/*, collections/*) pointing here,
// with the shared secret set in SHOPIFY_WEBHOOK_SECRET.
import { createHmac, timingSafeEqual } from "crypto";
import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";

export const dynamic = "force-dynamic";

const TOPICS = ["products/create", "products/update", "products/delete", "collections/create", "collections/update", "collections/delete"];

export async function POST(req: Request) {
  const secret = process.env.SHOPIFY_WEBHOOK_SECRET;
  if (!secret) return NextResponse.json({ error: "SHOPIFY_WEBHOOK_SECRET not configured" }, { status: 503 });
  const body = await req.text();
  const signature = req.headers.get("x-shopify-hmac-sha256") || "";
  const expected = createHmac("sha256", secret).update(body, "utf8").digest("base64");
  const a = Buffer.from(signature), b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return NextResponse.json({ error: "Invalid signature" }, { status: 401 });

  const topic = req.headers.get("x-shopify-topic") || "";
  if (!TOPICS.includes(topic)) return NextResponse.json({ ok: true, ignored: topic });
  revalidatePath("/", "layout");
  try {
    const payload = JSON.parse(body) as { handle?: unknown };
    if (typeof payload.handle === "string" && payload.handle) revalidatePath(`/products/${payload.handle}`);
  } catch { /* body was not JSON — layout revalidation above still applies */ }
  return NextResponse.json({ ok: true });
}
