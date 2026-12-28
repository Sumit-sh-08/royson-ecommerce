// Client-safe helper for turning account API error responses into copy.
export type AccountApiErrorInfo = {
  message: string;
  requiresLogin: boolean;
  error?: string;
};

export function parseAccountApiError(
  status: number,
  data: unknown,
): AccountApiErrorInfo {
  const body =
    data && typeof data === "object"
      ? (data as { error?: unknown; message?: unknown })
      : {};
  const code = typeof body.error === "string" ? body.error : "";
  const serverMessage =
    typeof body.message === "string" && body.message.trim()
      ? body.message.trim().slice(0, 200)
      : "";

  if (status === 401 || code === "session_expired" || code === "unauthorized") {
    return {
      message:
        "Your session has expired. Please sign in again to continue.",
      requiresLogin: true,
      error: code,
    };
  }
  if (status === 403 || code === "csrf_failed") {
    return {
      message: "Security check failed. Please refresh the page and try again.",
      requiresLogin: false,
      error: code,
    };
  }
  if (status === 429 || code === "throttled") {
    return {
      message: "Too many requests. Please wait a moment and try again.",
      requiresLogin: false,
      error: code,
    };
  }
  if (code === "invalid_input" && serverMessage) {
    return { message: serverMessage, requiresLogin: false, error: code };
  }
  if (code === "not_found") {
    return {
      message: "That address could not be found. Please refresh and try again.",
      requiresLogin: false,
      error: code,
    };
  }
  if (
    status === 503 ||
    code === "not_configured" ||
    code === "service_unavailable"
  ) {
    return {
      message:
        "The account service is temporarily unavailable. Please try again shortly.",
      requiresLogin: false,
      error: code,
    };
  }
  return {
    message: serverMessage || "We couldn't save your changes. Please try again.",
    requiresLogin: false,
    error: code || undefined,
  };
}
