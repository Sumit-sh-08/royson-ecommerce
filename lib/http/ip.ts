// Best-effort client IP extraction from proxy headers (validated syntactically).

function isValidIpv4(value: string): boolean {
  const parts = value.split(".");
  if (parts.length !== 4) return false;
  return parts.every((part) => {
    if (!/^\d{1,3}$/.test(part)) return false;
    const n = Number(part);
    return n >= 0 && n <= 255 && String(n) === part;
  });
}

function isValidIpv6(value: string): boolean {
  return (
    value.length >= 3 &&
    value.length <= 45 &&
    value.includes(":") &&
    /^[0-9a-fA-F:.]+$/.test(value)
  );
}

export function isValidIp(value: string): boolean {
  return isValidIpv4(value) || isValidIpv6(value);
}

export function getClientIp(req: Request): string | null {
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) {
    for (const part of forwarded.split(",")) {
      const candidate = part.trim();
      if (candidate && isValidIp(candidate)) return candidate;
    }
  }
  const realIp = req.headers.get("x-real-ip")?.trim();
  if (realIp && isValidIp(realIp)) return realIp;
  return null;
}
