import { networkInterfaces } from "node:os";

/**
 * First non-internal IPv4 address, for the startup log line only. Replaces the
 * `ip` package, whose isPublic SSRF advisory has no fixed release (F-32).
 */
export const getLocalIP = (): string => {
  for (const addrs of Object.values(networkInterfaces())) {
    for (const addr of addrs ?? []) {
      if (addr.family === "IPv4" && !addr.internal) return addr.address;
    }
  }
  return "127.0.0.1";
};
