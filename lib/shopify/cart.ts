// Server-only cart mutations (Storefront Cart API).
// Checkout redirects to Shopify's checkoutUrl — existing Razorpay config in
// Shopify keeps handling payment. No custom payment code lives here.
import "server-only";
import { shopify } from "./client";
const LINE = `id quantity merchandise { ... on ProductVariant { id title selectedOptions { name value } product { title handle featuredImage { url altText } } price { amount } compareAtPrice { amount } availableForSale } }`;
const CART = `id checkoutUrl totalQuantity cost { subtotalAmount { amount currencyCode } } lines(first: 50) { edges { node { ${LINE} } } }`;
const USER_ERRORS = `userErrors { field message code }`;

type CartUserError = { field?: (string | null)[] | null; message: string; code?: string };
export class ShopifyCartError extends Error {
  readonly userErrors: CartUserError[];
  constructor(userErrors: CartUserError[]) {
    super(userErrors.map((e) => e.message).join("; ") || "Shopify rejected this cart change.");
    this.name = "ShopifyCartError";
    this.userErrors = userErrors;
  }
}

/** Cart mutations return HTTP 200 with userErrors — surface them, don't
 * silently treat a rejected (e.g. sold-out) line as a successful cart. */
export function unwrapCartPayload<T extends { userErrors?: CartUserError[] | null }>(payload: T | null | undefined): T {
  if (!payload) throw new ShopifyCartError([{ message: "Shopify did not return a cart. Please try again." }]);
  if (payload.userErrors?.length) throw new ShopifyCartError(payload.userErrors);
  return payload;
}
type GCart = { id: string; checkoutUrl: string; totalQuantity: number; cost: { subtotalAmount: { amount: string } }; lines: { edges: { node: { id: string; quantity: number; merchandise: { id: string; title: string; selectedOptions: { name: string; value: string }[]; product: { title: string; handle: string; featuredImage?: { url: string } }; price: { amount: string } } } }[] } };

export const createCart = async (lines: { merchandiseId: string; quantity: number }[]) => {
  const r = await shopify<{ cartCreate: { cart: GCart; userErrors?: CartUserError[] } }>(`mutation($lines:[CartLineInput!]!){ cartCreate(input:{lines:$lines}) { cart { ${CART} } ${USER_ERRORS} } }`, { lines }, 0, { noStore: true });
  unwrapCartPayload(r.cartCreate);
  if (!r.cartCreate.cart) throw new ShopifyCartError([{ message: "Shopify could not create your bag. Please try again." }]);
  return r;
};
export const addLines = async (cartId: string, lines: { merchandiseId: string; quantity: number }[]) => {
  const r = await shopify<{ cartLinesAdd: { cart: GCart; userErrors?: CartUserError[] } }>(`mutation($id:ID!,$lines:[CartLineInput!]!){ cartLinesAdd(cartId:$id,lines:$lines){ cart { ${CART} } ${USER_ERRORS} } }`, { id: cartId, lines }, 0, { noStore: true });
  unwrapCartPayload(r.cartLinesAdd);
  if (!r.cartLinesAdd?.cart) throw new ShopifyCartError([{ message: "This item could not be added to your bag. It may have sold out." }]);
  return r;
};
export const updateLines = async (cartId: string, lines: { id: string; quantity: number }[]) => {
  const r = await shopify<{ cartLinesUpdate: { cart: GCart; userErrors?: CartUserError[] } }>(`mutation($id:ID!,$lines:[CartLineUpdateInput!]!){ cartLinesUpdate(cartId:$id,lines:$lines){ cart { ${CART} } ${USER_ERRORS} } }`, { id: cartId, lines }, 0, { noStore: true });
  unwrapCartPayload(r.cartLinesUpdate);
  return r;
};
export const removeLines = async (cartId: string, lineIds: string[]) => {
  const r = await shopify<{ cartLinesRemove: { cart: GCart; userErrors?: CartUserError[] } }>(`mutation($id:ID!,$ids:[ID!]!){ cartLinesRemove(cartId:$id,lineIds:$ids){ cart { ${CART} } ${USER_ERRORS} } }`, { id: cartId, ids: lineIds }, 0, { noStore: true });
  unwrapCartPayload(r.cartLinesRemove);
  return r;
};
export const applyDiscount = async (cartId: string, code: string) => {
  const r = await shopify<{ cartDiscountCodesUpdate: { cart: GCart; userErrors?: CartUserError[] } }>(`mutation($id:ID!,$codes:[String!]!){ cartDiscountCodesUpdate(cartId:$id,discountCodes:$codes){ cart { ${CART} } ${USER_ERRORS} } }`, { id: cartId, codes: [code] }, 0, { noStore: true });
  unwrapCartPayload(r.cartDiscountCodesUpdate);
  return r;
};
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
