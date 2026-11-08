// Fetching addresses that newsroom owners give us, without letting them point
// our server at private or internal addresses.

function isPrivateIPv4(host: string): boolean {
  const m = host.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (!m) return false;
  const [a, b] = [Number(m[1]), Number(m[2])];
  return (
    a === 0 || a === 10 || a === 127 || a >= 224 ||
    (a === 100 && b >= 64 && b <= 127) || // carrier-grade NAT
    (a === 169 && b === 254) || // link-local, cloud metadata
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168) ||
    (a === 198 && (b === 18 || b === 19))
  );
}

function isPrivateIPv6(addr: string): boolean {
  const a = addr.toLowerCase();
  return (
    a === "::" || a === "::1" || a.startsWith("fc") || a.startsWith("fd") || a.startsWith("fe80") ||
    a.startsWith("::ffff:")
  );
}

/** The address as a URL if it's a public http(s) web address, otherwise null. */
export function publicWebUrl(input: string): URL | null {
  let u: URL;
  try {
    u = new URL(input.trim());
  } catch {
    return null;
  }
  if (u.protocol !== "https:" && u.protocol !== "http:") return null;
  if (u.username || u.password) return null;
  if (u.port && u.port !== "80" && u.port !== "443") return null;
  const host = u.hostname.toLowerCase().replace(/\.$/, "");
  if (!host.includes(".")) return null; // localhost, intranet names
  if (host.startsWith("[")) return null; // IPv6 literals
  if (/\.(localhost|local|internal|lan|home|corp|intranet)$/.test(host)) return null;
  if (isPrivateIPv4(host)) return null;
  if (/^[\d.]+$/.test(host) && !/^\d{1,3}(\.\d{1,3}){3}$/.test(host)) return null; // odd numeric forms
  return u;
}

// Where the runtime allows it, also check what the name points to.
async function resolvesToPrivate(host: string): Promise<boolean> {
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(host)) return false; // already checked
  const resolve = (Deno as unknown as { resolveDns?: (h: string, t: string) => Promise<string[]> }).resolveDns;
  if (typeof resolve !== "function") return false;
  for (const type of ["A", "AAAA"]) {
    try {
      const ips = await resolve(host, type);
      if (ips.some((ip) => (type === "A" ? isPrivateIPv4(ip) : isPrivateIPv6(ip)))) return true;
    } catch {
      // No records of this type, or lookups not permitted here.
    }
  }
  return false;
}

/**
 * fetch() for an owner-supplied address. Follows up to 5 redirects itself so
 * each hop is checked. Returns null when the address (or a redirect) isn't a
 * public web address.
 */
export async function safeFetch(input: string, init: RequestInit = {}, maxRedirects = 5): Promise<Response | null> {
  let current = publicWebUrl(input);
  for (let hop = 0; current && hop <= maxRedirects; hop++) {
    if (await resolvesToPrivate(current.hostname)) return null;
    const res = await fetch(current.toString(), { ...init, redirect: "manual" });
    if (res.status < 300 || res.status >= 400) return res;
    const location = res.headers.get("location");
    await res.body?.cancel();
    if (!location) return res;
    try {
      current = publicWebUrl(new URL(location, current).toString());
    } catch {
      return null;
    }
  }
  return null;
}
