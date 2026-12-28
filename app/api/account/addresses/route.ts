import {
  finalizeWithGate,
  jsonNoStore,
  readJsonObject,
  requireCustomerApi,
  accountErrorFinalResponse,
} from "@/lib/account/api-helpers";
import {
  createCustomerAddress,
  getCustomerProfile,
} from "@/lib/account/customer";
import {
  parseBooleanFlag,
  validateAddressInput,
} from "@/lib/account/validation";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const gate = await requireCustomerApi(req, { csrf: true });
  if (!gate.ok) return gate.response;

  const body = await readJsonObject(req);
  if (!body.ok) return body.response;

  const parsed = validateAddressInput(body.value);
  if (!parsed.ok) {
    return jsonNoStore(
      { error: "invalid_input", field: parsed.field, message: parsed.message },
      400,
    );
  }
  const makeDefault = parseBooleanFlag(body.value.makeDefault);

  try {
    const accessToken = gate.session.accessToken;
    const address = await createCustomerAddress(
      accessToken,
      parsed.value,
      makeDefault,
    );
    const profile = await getCustomerProfile(accessToken);
    const saved = profile.addresses.find((a) => a.id === address.id) ?? address;
    return finalizeWithGate(
      jsonNoStore({ ok: true, address: saved, addresses: profile.addresses }),
      gate,
    );
  } catch (err) {
    return accountErrorFinalResponse(err);
  }
}
