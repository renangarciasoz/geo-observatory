/**
 * Address rules for the checker's outbound fetch. Pure functions, no DNS here.
 * Everything that is not a public unicast address is blocked: private,
 * loopback, link-local, cloud metadata, multicast, reserved, and the IPv6
 * transition prefixes that can embed an IPv4 address.
 */
import { BlockList, isIP } from "node:net";

const blocked = new BlockList();

// IPv4
blocked.addSubnet("0.0.0.0", 8, "ipv4"); // "this" network
blocked.addSubnet("10.0.0.0", 8, "ipv4"); // private
blocked.addSubnet("100.64.0.0", 10, "ipv4"); // carrier-grade NAT
blocked.addSubnet("127.0.0.0", 8, "ipv4"); // loopback
blocked.addSubnet("169.254.0.0", 16, "ipv4"); // link-local and cloud metadata (169.254.169.254)
blocked.addSubnet("172.16.0.0", 12, "ipv4"); // private
blocked.addSubnet("192.0.0.0", 24, "ipv4"); // IETF protocol assignments
blocked.addSubnet("192.0.2.0", 24, "ipv4"); // documentation
blocked.addSubnet("192.88.99.0", 24, "ipv4"); // 6to4 relay
blocked.addSubnet("192.168.0.0", 16, "ipv4"); // private
blocked.addSubnet("198.18.0.0", 15, "ipv4"); // benchmarking
blocked.addSubnet("198.51.100.0", 24, "ipv4"); // documentation
blocked.addSubnet("203.0.113.0", 24, "ipv4"); // documentation
blocked.addSubnet("224.0.0.0", 4, "ipv4"); // multicast
blocked.addSubnet("240.0.0.0", 4, "ipv4"); // reserved, includes broadcast

// IPv6
blocked.addSubnet("::", 128, "ipv6"); // unspecified
blocked.addSubnet("::1", 128, "ipv6"); // loopback
// IPv4-mapped (::ffff:0:0/96) and IPv4-compatible (::/96) addresses are refused in
// isBlockedAddress itself. They can't be BlockList rules: Node stores IPv4 rules and
// addresses in mapped form, so those two subnets would match every IPv4 address.
blocked.addSubnet("64:ff9b::", 96, "ipv6"); // NAT64
blocked.addSubnet("64:ff9b:1::", 48, "ipv6"); // local NAT64
blocked.addSubnet("100::", 64, "ipv6"); // discard
blocked.addSubnet("2001::", 32, "ipv6"); // Teredo
blocked.addSubnet("2001:db8::", 32, "ipv6"); // documentation
blocked.addSubnet("2002::", 16, "ipv6"); // 6to4
blocked.addSubnet("fc00::", 7, "ipv6"); // unique local
blocked.addSubnet("fe80::", 10, "ipv6"); // link-local
blocked.addSubnet("fec0::", 10, "ipv6"); // site-local (deprecated)
blocked.addSubnet("ff00::", 8, "ipv6"); // multicast

// ::ffff:a.b.c.d, ::ffff:xxxx:xxxx, and the deprecated IPv4-compatible ::a.b.c.d / ::xxxx:xxxx forms.
const MAPPED_V4 = /^(?:::ffff:|::)(?:\d{1,3}(?:\.\d{1,3}){3}|[0-9a-f]{1,4}:[0-9a-f]{1,4})$/i;

/** True when the address must not be connected to. Unparseable input counts as blocked. */
export function isBlockedAddress(address: string): boolean {
  const trimmed = address.trim();
  const family = isIP(trimmed);
  if (family === 4) return blocked.check(trimmed, "ipv4");
  if (family === 6) {
    // IPv4-mapped addresses are refused outright. Public sites don't resolve to
    // them, and they are a classic way to smuggle a private IPv4 past checks.
    if (MAPPED_V4.test(trimmed)) return true;
    return blocked.check(trimmed, "ipv6");
  }
  return true;
}

/** Only the default web ports. Anything else looks like a probe of internal services. */
export function isAllowedPort(port: string, protocol: string): boolean {
  if (port === "") return true;
  if (protocol === "http:") return port === "80";
  if (protocol === "https:") return port === "443";
  return false;
}
