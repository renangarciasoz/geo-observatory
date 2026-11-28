import { describe, expect, it } from "vitest";
import { isAllowedPort, isBlockedAddress } from "@/lib/ip";

describe("isBlockedAddress", () => {
  it.each([
    "127.0.0.1",
    "127.255.255.254",
    "10.1.2.3",
    "172.16.0.1",
    "172.31.255.255",
    "192.168.1.1",
    "169.254.169.254",
    "100.64.0.1",
    "0.0.0.0",
    "224.0.0.1",
    "255.255.255.255",
    "192.0.2.10",
    "198.18.0.1",
    "::1",
    "::",
    "fe80::1",
    "fc00::1",
    "fd12:3456::1",
    "::ffff:127.0.0.1",
    "::ffff:10.0.0.1",
    "::ffff:169.254.169.254",
    "::ffff:8.8.8.8",
    "64:ff9b::7f00:1",
    "2002:7f00:1::",
    "2001:db8::1",
    "ff02::1",
  ])("blocks %s", (address) => {
    expect(isBlockedAddress(address)).toBe(true);
  });

  it.each(["8.8.8.8", "1.1.1.1", "93.184.216.34", "172.32.0.1", "172.15.255.255", "11.0.0.1", "2606:4700::1111", "2001:4860:4860::8888"])(
    "allows %s",
    (address) => {
      expect(isBlockedAddress(address)).toBe(false);
    },
  );

  it("treats anything unparseable as blocked", () => {
    expect(isBlockedAddress("not an ip")).toBe(true);
    expect(isBlockedAddress("")).toBe(true);
    expect(isBlockedAddress("example.com")).toBe(true);
  });
});

describe("isAllowedPort", () => {
  it("accepts only the default port for the scheme", () => {
    expect(isAllowedPort("", "https:")).toBe(true);
    expect(isAllowedPort("", "http:")).toBe(true);
    expect(isAllowedPort("443", "https:")).toBe(true);
    expect(isAllowedPort("80", "http:")).toBe(true);
    expect(isAllowedPort("8080", "http:")).toBe(false);
    expect(isAllowedPort("80", "https:")).toBe(false);
    expect(isAllowedPort("22", "http:")).toBe(false);
  });
});
