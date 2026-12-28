import {
  finalizeWithGate,
  jsonNoStore,
  readJsonObject,
  requireCustomerApi,
  accountErrorFinalResponse,
} from "@/lib/account/api-helpers";
import {
  deleteCustomerAddress,
  getCustomerProfile,
  updateCustomerAddress,
} from "@/lib/account/customer";
import { addressGidFromNumeric } from "@/lib/account/ids";
import {
  parseBooleanFlag,
  validateAddressInput,
  type AddressInput,
} from "@/lib/account/validation";

export const dynamic = "force-dynamic";

const ADDRESS_FIELD_KEYS = [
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
] as const;

type RouteContext = { params: Promise<{ id: string }> };

export async function PATCH(req: Request, context: RouteContext) {
  const gate = await requireCustomerApi(req, { csrf: true });
  if (!gate.ok) return gate.response;

  const { id } = await context.params;
  const addressId = addressGidFromNumeric(id);
  if (!addressId) {
    return jsonNoStore({ error: "not_found" }, 404);
  }

  const body = await readJsonObject(req);
  if (!body.ok) return body.response;

  const hasAddressFields = ADDRESS_FIELD_KEYS.some((key) => key in body.value);
  let addressInput: AddressInput | null = null;
  if (hasAddressFields) {
    const parsed = validateAddressInput(body.value);
    if (!parsed.ok) {
      return jsonNoStore(
        { error: "invalid_input", field: parsed.field, message: parsed.message },
        400,
      );
    }
    addressInput = parsed.value;
  }
  const makeDefault = parseBooleanFlag(body.value.makeDefault);
  if (!addressInput && !makeDefault) {
    return jsonNoStore({ error: "invalid_input" }, 400);
  }

  try {
    const accessToken = gate.session.accessToken;
    await updateCustomerAddress(accessToken, addressId, addressInput, makeDefault);
    const profile = await getCustomerProfile(accessToken);
    return finalizeWithGate(
      jsonNoStore({ ok: true, addresses: profile.addresses }),
      gate,
    );
  } catch (err) {
    return accountErrorFinalResponse(err);
  }
}

export async function DELETE(req: Request, context: RouteContext) {
  const gate = await requireCustomerApi(req, { csrf: true });
  if (!gate.ok) return gate.response;

  const { id } = await context.params;
  const addressId = addressGidFromNumeric(id);
  if (!addressId) {
    return jsonNoStore({ error: "not_found" }, 404);
  }

  try {
    const accessToken = gate.session.accessToken;
    await deleteCustomerAddress(accessToken, addressId);
    const profile = await getCustomerProfile(accessToken);
    return finalizeWithGate(
      jsonNoStore({ ok: true, addresses: profile.addresses }),
      gate,
    );
  } catch (err) {
    return accountErrorFinalResponse(err);
  }
}
