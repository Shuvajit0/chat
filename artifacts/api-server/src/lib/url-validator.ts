import dns from "dns/promises";
import net from "net";

const BLOCKED_HOSTNAMES = new Set([
  "localhost",
  "127.0.0.1",
  "::1",
  "0.0.0.0",
]);

const PRIVATE_CIDR_PATTERNS = [
  /^10\.\d{1,3}\.\d{1,3}\.\d{1,3}$/,
  /^172\.(1[6-9]|2\d|3[01])\.\d{1,3}\.\d{1,3}$/,
  /^192\.168\.\d{1,3}\.\d{1,3}$/,
  /^169\.254\.\d{1,3}\.\d{1,3}$/,
  /^100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\.\d{1,3}\.\d{1,3}$/,
  /^127\.\d{1,3}\.\d{1,3}\.\d{1,3}$/,
  /^::1$/,
  /^fc[0-9a-f]{2}:/i,
  /^fd[0-9a-f]{2}:/i,
  /^fe80:/i,
];

const CLOUD_METADATA_HOSTNAMES = [
  "169.254.169.254",
  "metadata.google.internal",
  "metadata.goog",
];

function isPrivateIp(ip: string): boolean {
  if (BLOCKED_HOSTNAMES.has(ip)) return true;
  if (CLOUD_METADATA_HOSTNAMES.includes(ip)) return true;
  return PRIVATE_CIDR_PATTERNS.some((pattern) => pattern.test(ip));
}

export async function validatePublicUrl(rawUrl: string): Promise<string | null> {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return "Invalid URL";
  }

  if (!["http:", "https:"].includes(parsed.protocol)) {
    return "Only http and https URLs are allowed";
  }

  const hostname = parsed.hostname.toLowerCase();

  if (isPrivateIp(hostname)) {
    return "Access to internal addresses is not allowed";
  }

  if (net.isIP(hostname) === 0) {
    try {
      const addresses = await dns.lookup(hostname, { all: true });
      for (const { address } of addresses) {
        if (isPrivateIp(address)) {
          return "Access to internal addresses is not allowed";
        }
      }
    } catch {
      return "Could not resolve hostname";
    }
  }

  return null;
}
