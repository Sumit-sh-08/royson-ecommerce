// Client-safe DTOs returned by /api/account/* and passed to account UI.
// Never includes access tokens, refresh tokens, ID tokens or raw Shopify IDs
// beyond what the signed-in customer is allowed to see.

export type MoneyDTO = { amount: string; currencyCode: string };

export type CustomerAddressDTO = {
  id: string;
  firstName: string;
  lastName: string;
  company: string;
  address1: string;
  address2: string;
  city: string;
  province: string;
  zoneCode: string;
  zip: string;
  country: string;
  countryCode: string;
  phoneNumber: string;
  formatted: string[];
  isDefault: boolean;
};

export type CustomerProfileDTO = {
  id: string;
  firstName: string;
  lastName: string;
  displayName: string;
  email: string;
  phoneNumber: string;
  createdAt: string;
  defaultAddressId: string | null;
  addresses: CustomerAddressDTO[];
};

export type OrderLineDTO = {
  title: string;
  variantTitle: string;
  quantity: number;
  imageUrl: string;
  imageAlt: string;
  totalPrice?: MoneyDTO;
};

export type OrderSummaryDTO = {
  id: string;
  /** Numeric portion of the Shopify order GID, used in /account/orders/[id]. */
  routeId: string;
  name: string;
  number: number;
  processedAt: string;
  createdAt: string;
  financialStatus: string;
  fulfillmentStatus: string;
  totalPrice?: MoneyDTO;
  lineItems: OrderLineDTO[];
};

export type OrderConnectionDTO = {
  orders: OrderSummaryDTO[];
  pageInfo: { hasNextPage: boolean; endCursor: string | null };
};

export type TrackingDTO = {
  company: string;
  number: string;
  url: string;
};

export type FulfillmentDTO = {
  id: string;
  status: string;
  latestShipmentStatus: string;
  createdAt: string;
  estimatedDeliveryAt: string | null;
  tracking: TrackingDTO[];
  items: { title: string; variantTitle: string; quantity: number }[];
};

export type TrackingOrderDTO = {
  id: string;
  routeId: string;
  name: string;
  number: number;
  processedAt: string;
  financialStatus: string;
  fulfillmentStatus: string;
  totalPrice?: MoneyDTO;
  shippingAddress?: CustomerAddressDTO;
  fulfillments: FulfillmentDTO[];
};

export type OrderDetailDTO = OrderSummaryDTO & {
  confirmationNumber: string;
  subtotal?: MoneyDTO;
  totalShipping?: MoneyDTO;
  totalTax?: MoneyDTO;
  totalRefunded?: MoneyDTO;
  lineItems: OrderLineDTO[];
  shippingAddress?: CustomerAddressDTO;
  billingAddress?: CustomerAddressDTO;
  fulfillments: FulfillmentDTO[];
  statusPageUrl?: string;
};
