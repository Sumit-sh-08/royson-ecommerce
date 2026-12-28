import {
  finalizeWithGate,
  jsonNoStore,
  readJsonObject,
  requireCustomerApi,
  accountErrorFinalResponse,
} from "@/lib/account/api-helpers";
import { updateCustomerName } from "@/lib/account/customer";
import { validateProfileInput } from "@/lib/account/validation";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const gate = await requireCustomerApi(req, { csrf: true });
  if (!gate.ok) return gate.response;

  const body = await readJsonObject(req);
  if (!body.ok) return body.response;

  const parsed = validateProfileInput(body.value);
  if (!parsed.ok) {
    return jsonNoStore(
      { error: "invalid_input", field: parsed.field, message: parsed.message },
      400,
    );
  }

  try {
    const customer = await updateCustomerName(
      gate.session.accessToken,
      parsed.value,
    );
    return finalizeWithGate(
      jsonNoStore({
        ok: true,
        profile: {
          firstName: customer.firstName,
          lastName: customer.lastName,
          displayName: customer.displayName,
        },
      }),
      gate,
    );
  } catch (err) {
    return accountErrorFinalResponse(err);
  }
}
