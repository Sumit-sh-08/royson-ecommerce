// Server-only Customer Account API client + data mapping.
// Every request is scoped to the signed-in customer's access token; Shopify
// enforces ownership of orders and addresses. We never accept a customer ID
// from the browser.
import "server-only";
import { getCustomerAuthConfig, USER_AGENT } from "@/lib/auth/config";
import { getCustomerApiDiscovery } from "@/lib/auth/discovery";
import type {
  CustomerAddressDTO,
  CustomerProfileDTO,
  FulfillmentDTO,
  MoneyDTO,
  OrderConnectionDTO,
  OrderDetailDTO,
  OrderLineDTO,
  OrderSummaryDTO,
  TrackingDTO,
  TrackingOrderDTO,
} from "@/types/account";

export type CustomerUserError = {
  field?: (string | number)[] | null;
  message: string;
  code?: string | null;
};

export class AccountApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly userErrors?: CustomerUserError[];
  constructor(status: number, code: string, userErrors?: CustomerUserError[]) {
    super(code);
    this.name = "AccountApiError";
    this.status = status;
    this.code = code;
    this.userErrors = userErrors;
  }
}

// ---------------------------------------------------------------------------
// Raw GraphQL response shapes
// ---------------------------------------------------------------------------

type RawMoney = { amount: string; currencyCode: string } | null;

type RawAddress = {
  id?: string | null;
  firstName?: string | null;
  lastName?: string | null;
  company?: string | null;
  address1?: string | null;
  address2?: string | null;
  city?: string | null;
  province?: string | null;
  zip?: string | null;
  zoneCode?: string | null;
  country?: string | null;
  countryCode?: string | null;
  phoneNumber?: string | null;
  formatted?: string[] | null;
};

type RawCustomer = {
  id: string;
  firstName?: string | null;
  lastName?: string | null;
  displayName: string;
  emailAddress?: { emailAddress?: string | null } | null;
  phoneNumber?: { phoneNumber?: string | null } | null;
  creationDate: string;
  defaultAddress?: { id: string } | null;
  addresses?: {
    nodes: (RawAddress | null)[];
    pageInfo?: { hasNextPage: boolean; endCursor?: string | null };
  } | null;
};

type RawLineItem = {
  title: string;
  name: string;
  variantTitle?: string | null;
  quantity: number;
  sku?: string | null;
  image?: { url: string; altText?: string | null } | null;
  totalPrice?: RawMoney;
  productId?: string | null;
  variantId?: string | null;
};

type RawFulfillment = {
  id: string;
  createdAt: string;
  status?: string | null;
  latestShipmentStatus?: string | null;
  estimatedDeliveryAt?: string | null;
  trackingInformation?: {
    company?: string | null;
    number?: string | null;
    url?: string | null;
  }[] | null;
  fulfillmentLineItems?: {
    nodes: ({
      quantity?: number | null;
      lineItem?: { name?: string | null; variantTitle?: string | null } | null;
    } | null)[];
  } | null;
};

type RawOrder = {
  id: string;
  name: string;
  number: number;
  confirmationNumber?: string | null;
  processedAt: string;
  createdAt: string;
  financialStatus?: string | null;
  fulfillmentStatus?: string | null;
  totalPrice?: RawMoney;
  subtotal?: RawMoney;
  totalShipping?: RawMoney;
  totalTax?: RawMoney;
  totalRefunded?: RawMoney;
  lineItems?: { nodes: (RawLineItem | null)[] } | null;
  shippingAddress?: RawAddress | null;
  billingAddress?: RawAddress | null;
  fulfillments?: { nodes: (RawFulfillment | null)[] } | null;
  statusPageUrl?: string | null;
};

// ---------------------------------------------------------------------------
// GraphQL fragments / operations
// ---------------------------------------------------------------------------

const ADDRESS_FIELDS = `
  id firstName lastName company address1 address2 city province zip zoneCode
  country countryCode phoneNumber formatted(withName: true, withCompany: true)
`;

const USER_ERROR_FIELDS = `field message code`;

const PROFILE_QUERY = `
  query CustomerProfile($after: String) {
    customer {
      id firstName lastName displayName
      emailAddress { emailAddress }
      phoneNumber { phoneNumber }
      creationDate
      defaultAddress { id }
      addresses(first: 10, after: $after) {
        nodes { ${ADDRESS_FIELDS} }
        pageInfo { hasNextPage endCursor }
      }
    }
  }
`;

const ORDER_BASE_FIELDS = `
  id name number processedAt createdAt financialStatus fulfillmentStatus
  totalPrice { amount currencyCode }
`;

const ORDER_SUMMARY_FIELDS = `
  ${ORDER_BASE_FIELDS}
  lineItems(first: 20) {
    nodes {
      title name variantTitle quantity
      image { url altText }
      totalPrice { amount currencyCode }
    }
  }
`;

const FULFILLMENT_FIELDS = `
  id createdAt status latestShipmentStatus estimatedDeliveryAt
  trackingInformation { company number url }
  fulfillmentLineItems(first: 20) {
    nodes { quantity lineItem { name variantTitle } }
  }
`;

const TRACKING_ORDER_FIELDS = `
  id name number processedAt createdAt financialStatus fulfillmentStatus
  totalPrice { amount currencyCode }
  shippingAddress { ${ADDRESS_FIELDS} }
  fulfillments(first: 10) { nodes { ${FULFILLMENT_FIELDS} } }
`;

const ORDERS_QUERY = `
  query CustomerOrders($first: Int!, $after: String) {
    customer {
      orders(first: $first, after: $after, reverse: true, sortKey: PROCESSED_AT) {
        nodes { ${ORDER_SUMMARY_FIELDS} }
        pageInfo { hasNextPage endCursor }
      }
    }
  }
`;

const TRACKING_ORDERS_QUERY = `
  query CustomerTrackingOrders($first: Int!) {
    customer {
      orders(first: $first, reverse: true, sortKey: PROCESSED_AT) {
        nodes { ${TRACKING_ORDER_FIELDS} }
      }
    }
  }
`;

const ORDER_DETAIL_QUERY = `
  query CustomerOrder($id: ID!) {
    order(id: $id) {
      ${ORDER_BASE_FIELDS}
      confirmationNumber
      subtotal { amount currencyCode }
      totalShipping { amount currencyCode }
      totalTax { amount currencyCode }
      totalRefunded { amount currencyCode }
      lineItems(first: 50) {
        nodes {
          title name variantTitle quantity sku
          image { url altText }
          totalPrice { amount currencyCode }
          productId variantId
        }
      }
      shippingAddress { ${ADDRESS_FIELDS} }
      billingAddress { ${ADDRESS_FIELDS} }
      fulfillments(first: 20) { nodes { ${FULFILLMENT_FIELDS} } }
      statusPageUrl
    }
  }
`;

const CUSTOMER_UPDATE_MUTATION = `
  mutation CustomerUpdate($input: CustomerUpdateInput!) {
    customerUpdate(input: $input) {
      customer { id firstName lastName displayName }
      userErrors { ${USER_ERROR_FIELDS} }
    }
  }
`;

const ADDRESS_CREATE_MUTATION = `
  mutation CustomerAddressCreate($address: CustomerAddressInput!, $defaultAddress: Boolean) {
    customerAddressCreate(address: $address, defaultAddress: $defaultAddress) {
      customerAddress { ${ADDRESS_FIELDS} }
      userErrors { ${USER_ERROR_FIELDS} }
    }
  }
`;

const ADDRESS_UPDATE_MUTATION = `
  mutation CustomerAddressUpdate($addressId: ID!, $address: CustomerAddressInput, $defaultAddress: Boolean) {
    customerAddressUpdate(addressId: $addressId, address: $address, defaultAddress: $defaultAddress) {
      customerAddress { ${ADDRESS_FIELDS} }
      userErrors { ${USER_ERROR_FIELDS} }
    }
  }
`;

const ADDRESS_DELETE_MUTATION = `
  mutation CustomerAddressDelete($addressId: ID!) {
    customerAddressDelete(addressId: $addressId) {
      deletedAddressId
      userErrors { ${USER_ERROR_FIELDS} }
    }
  }
`;

// ---------------------------------------------------------------------------
// Low-level transport
// ---------------------------------------------------------------------------

async function customerRequest<T>(
  accessToken: string,
  query: string,
  variables: Record<string, unknown> = {},
): Promise<T> {
  const cfg = getCustomerAuthConfig();
  if (!cfg.storeDomain) throw new AccountApiError(503, "not_configured");

  let endpoint: string;
  try {
    endpoint = (await getCustomerApiDiscovery(cfg.storeDomain)).graphql_api;
  } catch {
    throw new AccountApiError(503, "discovery_failed");
  }

  let res: Response;
  try {
    res = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
        // Shopify's Customer Account API accepts the raw access token here.
        Authorization: accessToken,
        "User-Agent": USER_AGENT,
      },
      body: JSON.stringify({ query, variables }),
      cache: "no-store",
      signal: AbortSignal.timeout(12000),
    });
  } catch {
    throw new AccountApiError(502, "network_error");
  }

  if (res.status === 401) throw new AccountApiError(401, "unauthorized");
  if (res.status === 429) throw new AccountApiError(429, "throttled");
  if (!res.ok) throw new AccountApiError(502, "http_error");

  let json: {
    data?: T;
    errors?: { message?: string; extensions?: { code?: string } }[];
  };
  try {
    json = await res.json();
  } catch {
    throw new AccountApiError(502, "invalid_response");
  }
  if (Array.isArray(json.errors) && json.errors.length > 0) {
    const code = json.errors[0]?.extensions?.code;
    if (code === "THROTTLED") throw new AccountApiError(429, "throttled");
    if (code === "ACCESS_DENIED" || code === "NOT_FOUND") {
      throw new AccountApiError(404, "not_found");
    }
    throw new AccountApiError(502, "graphql_error");
  }
  if (!json.data) throw new AccountApiError(502, "empty_response");
  return json.data;
}

// ---------------------------------------------------------------------------
// Mappers
// ---------------------------------------------------------------------------

function mapMoney(value: RawMoney | undefined): MoneyDTO | undefined {
  if (!value) return undefined;
  return { amount: String(value.amount), currencyCode: String(value.currencyCode) };
}

function clean(value: unknown): string {
  return typeof value === "string" ? value : "";
}

function mapAddress(
  raw: RawAddress,
  defaultAddressId: string | null = null,
): CustomerAddressDTO {
  const id = clean(raw.id);
  return {
    id,
    firstName: clean(raw.firstName),
    lastName: clean(raw.lastName),
    company: clean(raw.company),
    address1: clean(raw.address1),
    address2: clean(raw.address2),
    city: clean(raw.city),
    province: clean(raw.province),
    zoneCode: clean(raw.zoneCode),
    zip: clean(raw.zip),
    country: clean(raw.country),
    countryCode: clean(raw.countryCode),
    phoneNumber: clean(raw.phoneNumber),
    formatted: Array.isArray(raw.formatted)
      ? raw.formatted.filter((line): line is string => typeof line === "string")
      : [],
    isDefault: Boolean(defaultAddressId && id && defaultAddressId === id),
  };
}

function mapLineItem(raw: RawLineItem): OrderLineDTO {
  return {
    title: clean(raw.title) || clean(raw.name),
    variantTitle: clean(raw.variantTitle),
    quantity: typeof raw.quantity === "number" ? raw.quantity : 0,
    imageUrl: clean(raw.image?.url),
    imageAlt: clean(raw.image?.altText) || clean(raw.title) || clean(raw.name),
    ...(mapMoney(raw.totalPrice) ? { totalPrice: mapMoney(raw.totalPrice) } : {}),
  };
}

function routeIdFromGid(gid: string): string {
  const match = /^gid:\/\/shopify\/Order\/(\d{1,20})$/.exec(gid);
  return match ? match[1] : "";
}

function mapOrderSummary(raw: RawOrder): OrderSummaryDTO {
  return {
    id: clean(raw.id),
    routeId: routeIdFromGid(clean(raw.id)),
    name: clean(raw.name),
    number: typeof raw.number === "number" ? raw.number : 0,
    processedAt: clean(raw.processedAt) || clean(raw.createdAt),
    createdAt: clean(raw.createdAt),
    financialStatus: clean(raw.financialStatus),
    fulfillmentStatus: clean(raw.fulfillmentStatus),
    ...(mapMoney(raw.totalPrice) ? { totalPrice: mapMoney(raw.totalPrice) } : {}),
    lineItems: (raw.lineItems?.nodes ?? [])
      .filter((item): item is RawLineItem => Boolean(item))
      .map(mapLineItem),
  };
}

function mapTracking(raw: RawFulfillment): FulfillmentDTO {
  const tracking: TrackingDTO[] = (raw.trackingInformation ?? [])
    .filter(Boolean)
    .map((t) => ({
      company: clean(t.company),
      number: clean(t.number),
      url: clean(t.url),
    }));
  return {
    id: clean(raw.id),
    status: clean(raw.status),
    latestShipmentStatus: clean(raw.latestShipmentStatus),
    createdAt: clean(raw.createdAt),
    estimatedDeliveryAt: raw.estimatedDeliveryAt
      ? clean(raw.estimatedDeliveryAt)
      : null,
    tracking,
    items: (raw.fulfillmentLineItems?.nodes ?? [])
      .filter((n): n is NonNullable<typeof n> => Boolean(n))
      .map((n) => ({
        title: clean(n.lineItem?.name),
        variantTitle: clean(n.lineItem?.variantTitle),
        quantity: typeof n.quantity === "number" ? n.quantity : 0,
      })),
  };
}

function mapOrderDetail(raw: RawOrder): OrderDetailDTO {
  const summary = mapOrderSummary(raw);
  const lineItems = (raw.lineItems?.nodes ?? [])
    .filter((item): item is RawLineItem => Boolean(item))
    .map(mapLineItem);
  return {
    ...summary,
    lineItems,
    confirmationNumber: clean(raw.confirmationNumber),
    ...(mapMoney(raw.subtotal) ? { subtotal: mapMoney(raw.subtotal) } : {}),
    ...(mapMoney(raw.totalShipping)
      ? { totalShipping: mapMoney(raw.totalShipping) }
      : {}),
    ...(mapMoney(raw.totalTax) ? { totalTax: mapMoney(raw.totalTax) } : {}),
    ...(mapMoney(raw.totalRefunded)
      ? { totalRefunded: mapMoney(raw.totalRefunded) }
      : {}),
    ...(raw.shippingAddress
      ? { shippingAddress: mapAddress(raw.shippingAddress) }
      : {}),
    ...(raw.billingAddress ? { billingAddress: mapAddress(raw.billingAddress) } : {}),
    fulfillments: (raw.fulfillments?.nodes ?? [])
      .filter((f): f is RawFulfillment => Boolean(f))
      .map(mapTracking),
    ...(raw.statusPageUrl ? { statusPageUrl: clean(raw.statusPageUrl) } : {}),
  };
}

function requireNoUserErrors(errors: CustomerUserError[] | undefined): void {
  if (errors && errors.length > 0) {
    throw new AccountApiError(400, "user_error", errors);
  }
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

export async function getCustomerProfile(
  accessToken: string,
): Promise<CustomerProfileDTO> {
  const addresses: RawAddress[] = [];
  let customer: RawCustomer | null = null;
  let after: string | null = null;
  let pages = 0;

  do {
    const data: { customer: RawCustomer | null } = await customerRequest(
      accessToken,
      PROFILE_QUERY,
      { after },
    );
    if (!data.customer) throw new AccountApiError(404, "customer_not_found");
    customer = data.customer;
    for (const node of customer.addresses?.nodes ?? []) {
      if (node) addresses.push(node);
    }
    const pageInfo = customer.addresses?.pageInfo;
    after = pageInfo?.hasNextPage && pageInfo.endCursor ? pageInfo.endCursor : null;
    pages += 1;
  } while (after && pages < 10);

  const defaultAddressId = customer.defaultAddress?.id ?? null;
  return {
    id: clean(customer.id),
    firstName: clean(customer.firstName),
    lastName: clean(customer.lastName),
    displayName: clean(customer.displayName),
    email: clean(customer.emailAddress?.emailAddress),
    phoneNumber: clean(customer.phoneNumber?.phoneNumber),
    createdAt: clean(customer.creationDate),
    defaultAddressId,
    addresses: addresses.map((a) => mapAddress(a, defaultAddressId)),
  };
}

export async function getOrders(
  accessToken: string,
  options: { first?: number; after?: string | null } = {},
): Promise<OrderConnectionDTO> {
  const first = Math.min(Math.max(options.first ?? 10, 1), 20);
  const after =
    options.after && options.after.length <= 512 ? options.after : null;
  const data: {
    customer: {
      orders: {
        nodes: (RawOrder | null)[];
        pageInfo: { hasNextPage: boolean; endCursor?: string | null };
      };
    } | null;
  } = await customerRequest(accessToken, ORDERS_QUERY, { first, after });

  const orders = (data.customer?.orders.nodes ?? [])
    .filter((o): o is RawOrder => Boolean(o))
    .map(mapOrderSummary);
  return {
    orders,
    pageInfo: {
      hasNextPage: Boolean(data.customer?.orders.pageInfo.hasNextPage),
      endCursor: data.customer?.orders.pageInfo.endCursor ?? null,
    },
  };
}

export async function getTrackingOrders(
  accessToken: string,
  first = 10,
): Promise<TrackingOrderDTO[]> {
  const data: {
    customer: { orders: { nodes: (RawOrder | null)[] } } | null;
  } = await customerRequest(accessToken, TRACKING_ORDERS_QUERY, {
    first: Math.min(Math.max(first, 1), 20),
  });

  return (data.customer?.orders.nodes ?? [])
    .filter((o): o is RawOrder => Boolean(o))
    .map((raw) => {
      const summary = mapOrderSummary(raw);
      return {
        id: summary.id,
        routeId: summary.routeId,
        name: summary.name,
        number: summary.number,
        processedAt: summary.processedAt,
        financialStatus: summary.financialStatus,
        fulfillmentStatus: summary.fulfillmentStatus,
        ...(summary.totalPrice ? { totalPrice: summary.totalPrice } : {}),
        ...(raw.shippingAddress
          ? { shippingAddress: mapAddress(raw.shippingAddress) }
          : {}),
        fulfillments: (raw.fulfillments?.nodes ?? [])
          .filter((f): f is RawFulfillment => Boolean(f))
          .map(mapTracking),
      };
    });
}

export async function getOrder(
  accessToken: string,
  orderRouteId: string,
): Promise<OrderDetailDTO | null> {
  if (!/^\d{1,20}$/.test(orderRouteId)) return null;
  const data: { order: RawOrder | null } = await customerRequest(
    accessToken,
    ORDER_DETAIL_QUERY,
    { id: `gid://shopify/Order/${orderRouteId}` },
  );
  if (!data.order) return null;
  return mapOrderDetail(data.order);
}

export async function updateCustomerName(
  accessToken: string,
  input: { firstName: string; lastName: string },
): Promise<{ firstName: string; lastName: string; displayName: string }> {
  const mutationInput: Record<string, unknown> = {
    firstName: input.firstName,
  };
  // Empty lastName clears it in Shopify (documented customerUpdate behavior).
  mutationInput.lastName = input.lastName;

  const data: {
    customerUpdate: {
      customer: { firstName?: string | null; lastName?: string | null; displayName?: string | null } | null;
      userErrors: CustomerUserError[];
    };
  } = await customerRequest(accessToken, CUSTOMER_UPDATE_MUTATION, {
    input: mutationInput,
  });
  requireNoUserErrors(data.customerUpdate.userErrors);
  const customer = data.customerUpdate.customer;
  if (!customer) throw new AccountApiError(400, "update_failed");
  return {
    firstName: clean(customer.firstName),
    lastName: clean(customer.lastName),
    displayName: clean(customer.displayName),
  };
}

export type AddressInput = {
  firstName?: string;
  lastName?: string;
  company?: string;
  address1?: string;
  address2?: string;
  city?: string;
  zoneCode?: string;
  zip?: string;
  countryCode?: string;
  phoneNumber?: string;
};

function addressInputToVariables(
  input: AddressInput,
  options: { clearEmpty?: boolean } = {},
): Record<string, string | null> {
  const out: Record<string, string | null> = {};
  const fields: (keyof AddressInput)[] = [
    "firstName",
    "lastName",
    "company",
    "address1",
    "address2",
    "city",
    "zoneCode",
    "zip",
    "countryCode",
    "phoneNumber",
  ];
  for (const field of fields) {
    if (!(field in input)) continue;
    const raw = input[field];
    if (typeof raw !== "string") continue;
    const value = raw.trim();
    if (value === "") {
      // On create, omit blank optional fields. On update, send explicit nulls
      // so clearing a saved field (company, address2, phone…) persists in
      // Shopify — omitted input fields keep their previous values.
      if (options.clearEmpty && field !== "address1" && field !== "city" && field !== "countryCode") {
        out[field] = null;
      }
      continue;
    }
    if (field === "countryCode") {
      out[field] = value.toUpperCase();
    } else if (field === "phoneNumber") {
      // Shopify documents phoneNumber in E.164 format (+<digits>).
      const digits = value.replace(/\D/g, "");
      out[field] = digits ? `+${digits}` : value;
    } else {
      out[field] = value;
    }
  }
  return out;
}

export async function createCustomerAddress(
  accessToken: string,
  input: AddressInput,
  makeDefault: boolean,
): Promise<CustomerAddressDTO> {
  const data: {
    customerAddressCreate: {
      customerAddress: RawAddress | null;
      userErrors: CustomerUserError[];
    };
  } = await customerRequest(accessToken, ADDRESS_CREATE_MUTATION, {
    address: addressInputToVariables(input),
    ...(makeDefault ? { defaultAddress: true } : {}),
  });
  requireNoUserErrors(data.customerAddressCreate.userErrors);
  if (!data.customerAddressCreate.customerAddress) {
    throw new AccountApiError(400, "address_create_failed");
  }
  const profile = await getCustomerProfile(accessToken);
  const createdId = clean(data.customerAddressCreate.customerAddress.id);
  return (
    profile.addresses.find((a) => a.id === createdId) ??
    mapAddress(
      data.customerAddressCreate.customerAddress,
      profile.defaultAddressId,
    )
  );
}

export async function updateCustomerAddress(
  accessToken: string,
  addressId: string,
  input: AddressInput | null,
  makeDefault: boolean,
): Promise<void> {
  // Ownership check: the address must belong to this customer's address book.
  const profile = await getCustomerProfile(accessToken);
  if (!profile.addresses.some((a) => a.id === addressId)) {
    throw new AccountApiError(404, "address_not_found");
  }
  const variables: Record<string, unknown> = { addressId };
  if (input) {
    variables.address = addressInputToVariables(input, { clearEmpty: true });
  }
  if (makeDefault) variables.defaultAddress = true;
  if (!variables.address && !variables.defaultAddress) {
    throw new AccountApiError(400, "nothing_to_update");
  }
  const data: {
    customerAddressUpdate: {
      customerAddress: RawAddress | null;
      userErrors: CustomerUserError[];
    };
  } = await customerRequest(accessToken, ADDRESS_UPDATE_MUTATION, variables);
  requireNoUserErrors(data.customerAddressUpdate.userErrors);
}

export async function deleteCustomerAddress(
  accessToken: string,
  addressId: string,
): Promise<void> {
  const profile = await getCustomerProfile(accessToken);
  if (!profile.addresses.some((a) => a.id === addressId)) {
    throw new AccountApiError(404, "address_not_found");
  }
  const data: {
    customerAddressDelete: {
      deletedAddressId: string | null;
      userErrors: CustomerUserError[];
    };
  } = await customerRequest(accessToken, ADDRESS_DELETE_MUTATION, { addressId });
  requireNoUserErrors(data.customerAddressDelete.userErrors);
  if (!data.customerAddressDelete.deletedAddressId) {
    throw new AccountApiError(400, "address_delete_failed");
  }
}
