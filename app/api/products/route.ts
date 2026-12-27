// Full catalogue for client-side pages (wishlist). Public storefront data
// only — same products the server pages render, live or demo.
import { NextResponse } from "next/server";
import { getProducts } from "@/lib/commerce";

export const revalidate = 60;

export async function GET() {
  return NextResponse.json(await getProducts());
}
