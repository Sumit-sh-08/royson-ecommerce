export interface ProductImage { url: string; alt: string }
export interface ProductVariant {
  id: string; title: string; size: string; color: string;
  price: number; compareAtPrice?: number; available: boolean; sku?: string;
  image?: ProductImage;
}
export interface Product {
  id: string; handle: string; title: string; description: string;
  category: string; // approved collection handle
  tags: string[]; fit?: string; fabric?: string; occasion?: string;
  /** Raw Shopify metafield custom.size_chart (JSON) — size-guide drawer. */
  sizeChart?: string;
  images: ProductImage[]; variants: ProductVariant[];
  price: number; compareAtPrice?: number; available: boolean;
  createdAt: string; updatedAt?: string; productType?: string; bestselling?: boolean;
}
export interface Collection { handle: string; title: string; description: string; image?: string }
export interface CartLine { lineId?: string; variantId: string; productId: string; handle: string; title: string; size: string; color: string; price: number; qty: number; image: string }
export type Cart = { id?: string; lines: CartLine[]; checkoutUrl?: string; discountCode?: string };
export const inr = (n: number) => new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(n);
