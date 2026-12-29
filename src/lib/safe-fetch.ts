import { lookup } from "node:dns";
import http from "node:http";
import https from "node:https";
import { BlockList, isIP, type LookupFunction } from "node:net";
import { env } from "./env";

const blocked = new BlockList();
for (const [ip, bits] of [["0.0.0.0", 8], ["10.0.0.0", 8], ["100.64.0.0", 10], ["127.0.0.0", 8], ["169.254.0.0", 16],
  ["172.16.0.0", 12], ["192.0.0.0", 24], ["192.168.0.0", 16], ["198.18.0.0", 15], ["224.0.0.0", 4], ["240.0.0.0", 4]] as const)
  blocked.addSubnet(ip, bits, "ipv4");

export function isPrivate(ip: string) {
  if (isIP(ip) === 4) return blocked.check(ip, "ipv4");
  // IPv6: only global unicast 2000::/3 is public; mapped/translated ranges can hide an IPv4 address
  const l = ip.toLowerCase();
  return !/^[23]/.test(l) || l.startsWith("2002:") || l.startsWith("2001:0:") || l.startsWith("2001::");
}

// Checked at connection time, so a hostname can't resolve to a public IP first and a private one later.
const guardedLookup: LookupFunction = (host, opts, cb) =>
  lookup(host, { ...opts, all: true }, (err, list) => {
    if (err) return cb(err, "", 0);
    const ok = list.filter((a) => !isPrivate(a.address));
    if (!ok.length) return cb(new Error("This address is on a private network."), "", 0);
    if (opts.all) (cb as unknown as (e: null, l: typeof ok) => void)(null, ok);
    else cb(null, ok[0].address, ok[0].family);
  });

/** For URLs typed in by users. No redirects, 10s limit; private addresses are blocked on the hosted version. */
export function safeRequest(url: string, init: { method?: string; headers?: Record<string, string>; body?: string | Buffer; max?: number } = {}) {
  return new Promise<{ status: number; text: string; data: Buffer }>((resolve, reject) => {
    const u = new URL(url);
    if (!["http:", "https:"].includes(u.protocol)) return reject(new Error("Only http and https URLs are allowed."));
    if (env.hosted) {
      if (u.protocol !== "https:") return reject(new Error("The URL must use https."));
      const host = u.hostname.replace(/^\[|\]$/g, "");
      if (isIP(host) && isPrivate(host)) return reject(new Error("This address is on a private network."));
    }
    const req = (u.protocol === "https:" ? https : http).request(u, {
      method: init.method ?? "GET", headers: init.headers, signal: AbortSignal.timeout(10_000),
      ...(env.hosted ? { lookup: guardedLookup } : {}),
    }, (res) => {
      const parts: Buffer[] = []; let size = 0;
      res.on("data", (d: Buffer) => { parts.push(d); size += d.length; if (size > (init.max ?? 1_000_000)) req.destroy(new Error("Response too large.")); });
      res.on("end", () => { const data = Buffer.concat(parts); resolve({ status: res.statusCode ?? 0, text: data.toString("utf8"), data }); });
      res.on("error", reject);
    });
    req.on("error", reject);
    req.end(init.body);
  });
}
