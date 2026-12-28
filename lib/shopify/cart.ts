// Server-only cart mutations (Storefront Cart API).
// Checkout redirects to Shopify's checkoutUrl — existing Razorpay config in
// Shopify keeps handling payment. No custom payment code lives here.
import "server-only";
import { shopify } from "./client";
const LINE = `id quantity merchandise { ... on ProductVariant { id title selectedOptions { name value } product { title handle featuredImage { url altText } } price { amount } } }`;
const CART = `id checkoutUrl totalQuantity cost { subtotalAmount { amount currencyCode } } lines(first: 50) { edges { node { ${LINE} } } }`;
type GCart = { id: string; checkoutUrl: string; totalQuantity: number; cost: { subtotalAmount: { amount: string } }; lines: { edges: { node: { id: string; quantity: number; merchandise: { id: string; title: string; selectedOptions: { name: string; value: string }[]; product: { title: string; handle: string; featuredImage?: { url: string } }; price: { amount: string } } } }[] } };

export const createCart = (lines: { merchandiseId: string; quantity: number }[]) =>
  shopify<{ cartCreate: { cart: GCart } }>(`mutation($lines:[CartLineInput!]!){ cartCreate(input:{lines:$lines}) { cart { ${CART} } } }`, { lines }, 0);
export const addLines = (cartId: string, lines: { merchandiseId: string; quantity: number }[]) =>
  shopify<{ cartLinesAdd: { cart: GCart } }>(`mutation($id:ID!,$lines:[CartLineInput!]!){ cartLinesAdd(cartId:$id,lines:$lines){ cart { ${CART} } } }`, { id: cartId, lines }, 0);
export const updateLines = (cartId: string, lines: { id: string; quantity: number }[]) =>
  shopify<{ cartLinesUpdate: { cart: GCart } }>(`mutation($id:ID!,$lines:[CartLineUpdateInput!]!){ cartLinesUpdate(cartId:$id,lines:$lines){ cart { ${CART} } } }`, { id: cartId, lines }, 0);
export const removeLines = (cartId: string, lineIds: string[]) =>
  shopify<{ cartLinesRemove: { cart: GCart } }>(`mutation($id:ID!,$ids:[ID!]!){ cartLinesRemove(cartId:$id,lineIds:$ids){ cart { ${CART} } } }`, { id: cartId, ids: lineIds }, 0);
export const applyDiscount = (cartId: string, code: string) =>
  shopify<{ cartDiscountCodesUpdate: { cart: GCart } }>(`mutation($id:ID!,$codes:[String!]!){ cartDiscountCodesUpdate(cartId:$id,discountCodes:$codes){ cart { ${CART} } } }`, { id: cartId, codes: [code] }, 0);
export const fetchCart = (cartId: string) =>
  shopify<{ cart: GCart | null }>(`query($id:ID!){ cart(id:$id){ ${CART} } }`, { id: cartId }, 0);

export type CartBuyerIdentityUpdateResult = {
  cartBuyerIdentityUpdate: {
    cart: GCart | null;
    userErrors: { field?: (string | null)[] | null; message: string }[];
  } | null;
};

/**
 * Associate the signed-in Shopify customer with the cart so the hosted
 * checkout recognises them. The access token is applied server-side only and
 * never returned to the browser. Callers treat failures as non-fatal and fall
 * back to a guest checkout URL.
 */
export const updateBuyerIdentity = (
  cartId: string,
  customerAccessToken: string,
  buyerIp?: string | null,
) =>
  shopify<CartBuyerIdentityUpdateResult>(
    `mutation($cartId:ID!,$buyerIdentity:CartBuyerIdentityInput!){ cartBuyerIdentityUpdate(cartId:$cartId,buyerIdentity:$buyerIdentity){ cart { ${CART} } userErrors { field message } } }`,
    { cartId, buyerIdentity: { customerAccessToken } },
    0,
    {
      noStore: true,
      ...(buyerIp ? { headers: { "Shopify-Storefront-Buyer-IP": buyerIp } } : {}),
    },
  );

export function mapCart(g: GCart | null) {
  if (!g) return { id: undefined, checkoutUrl: undefined, lines: [] };
  return {
    id: g.id, checkoutUrl: g.checkoutUrl,
    lines: g.lines.edges.map((e) => {
      const m = e.node.merchandise; const opt = Object.fromEntries(m.selectedOptions.map((o) => [o.name.toLowerCase(), o.value]));
      return { lineId: e.node.id, variantId: m.id, productId: m.id, handle: m.product.handle, title: m.product.title, size: opt.size || "—", color: opt.color || opt.colour || "As shown", price: parseFloat(m.price.amount), qty: e.node.quantity, image: m.product.featuredImage?.url || "" };
    }),
  };
}
