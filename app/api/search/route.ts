import { NextResponse } from "next/server";
import { searchProducts } from "@/lib/commerce";
export async function GET(req: Request) {
  const q = new URL(req.url).searchParams.get("q") || "";
  const results = await searchProducts(q);
  return NextResponse.json(results.map((p) => ({ handle: p.handle, title: p.title, price: p.price, category: p.category, image: p.images[0]?.url || "" })));
}
