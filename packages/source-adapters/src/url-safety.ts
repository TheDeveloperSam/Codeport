import { lookup } from "node:dns/promises";
import { isIP } from "node:net";

type Address = { address: string; family: number };
type Resolver = (hostname: string) => Promise<Address[]>;

export class SourceUrlError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "SourceUrlError";
  }
}

const blockedHostSuffixes = [".localhost", ".local", ".internal", ".test", ".invalid", ".example"];

function ipv4Octets(address: string): number[] | undefined {
  if (isIP(address) !== 4) return;
  const octets = address.split(".").map(Number);
  return octets.length === 4 && octets.every((part) => Number.isInteger(part) && part >= 0 && part <= 255)
    ? octets
    : undefined;
}

function inV4Range(octets: number[], base: number[], prefix: number) {
  let value = 0;
  let network = 0;
  for (let i = 0; i < 4; i++) {
    value = (value << 8) | octets[i]!;
    network = (network << 8) | base[i]!;
  }
  const mask = prefix === 0 ? 0 : (0xffffffff << (32 - prefix)) >>> 0;
  return ((value >>> 0) & mask) === ((network >>> 0) & mask);
}

const blockedV4Ranges: Array<[number[], number]> = [
  [[0, 0, 0, 0], 8],
  [[10, 0, 0, 0], 8],
  [[100, 64, 0, 0], 10],
  [[127, 0, 0, 0], 8],
  [[169, 254, 0, 0], 16],
  [[172, 16, 0, 0], 12],
  [[192, 0, 0, 0], 24],
  [[192, 0, 2, 0], 24],
  [[192, 88, 99, 0], 24],
  [[192, 168, 0, 0], 16],
  [[198, 18, 0, 0], 15],
  [[198, 51, 100, 0], 24],
  [[203, 0, 113, 0], 24],
  [[224, 0, 0, 0], 4],
];

function parseIpv6(address: string): number[] | undefined {
  if (isIP(address) !== 6 || address.includes("%")) return;
  let source = address.toLowerCase();
  const v4Tail = source.match(/(?:^|:)(\d{1,3}(?:\.\d{1,3}){3})$/)?.[1];
  if (v4Tail) {
    const octets = ipv4Octets(v4Tail);
    if (!octets) return;
    const words = [((octets[0]! << 8) | octets[1]!), ((octets[2]! << 8) | octets[3]!)];
    source = source.slice(0, source.length - v4Tail.length) + words.map((word) => word.toString(16)).join(":");
  }
  const halves = source.split("::");
  if (halves.length > 2) return;
  const left = halves[0] ? halves[0].split(":").filter(Boolean) : [];
  const right = halves.length === 2 && halves[1] ? halves[1].split(":").filter(Boolean) : [];
  if (halves.length === 1 && left.length !== 8) return;
  const fill = 8 - left.length - right.length;
  if (fill < 0 || (halves.length === 2 && fill < 1)) return;
  const words = [...left, ...Array.from({ length: fill }, () => "0"), ...right].map((part) => {
    if (!/^[0-9a-f]{1,4}$/.test(part)) return Number.NaN;
    return Number.parseInt(part, 16);
  });
  return words.length === 8 && words.every(Number.isInteger) ? words : undefined;
}

function isBlockedV6(address: string) {
  const words = parseIpv6(address);
  if (!words) return true;
  if (words.every((word) => word === 0)) return true; // unspecified
  if (words.slice(0, 7).every((word) => word === 0) && words[7] === 1) return true; // loopback
  if ((words[0]! & 0xfe00) === 0xfc00) return true; // unique local
  if ((words[0]! & 0xffc0) === 0xfe80) return true; // link local
  if ((words[0]! & 0xff00) === 0xff00) return true; // multicast
  if ((words[0]! & 0xe000) !== 0x2000) return true; // not global unicast
  if (words[0] === 0x2001 && words[1] === 0x0db8) return true; // documentation
  if (words[0] === 0x2002) return true; // 6to4 embeds IPv4 addresses
  if (words[0] === 0x0064 && words[1] === 0xff9b) return true; // NAT64 well-known prefix
  if (words[0] === 0x2001 && words[1] === 0) return true; // Teredo tunnel
  return false;
}

export function isPublicAddress(address: string) {
  const family = isIP(address);
  if (family === 4) {
    const octets = ipv4Octets(address);
    return !!octets && !blockedV4Ranges.some(([base, prefix]) => inV4Range(octets, base, prefix));
  }
  if (family === 6) return !isBlockedV6(address);
  return false;
}

async function resolveAll(hostname: string): Promise<Address[]> {
  return lookup(hostname, { all: true, verbatim: true });
}

export async function validatePublicSourceUrl(input: string, resolver: Resolver = resolveAll): Promise<URL> {
  let url: URL;
  try {
    url = new URL(input);
  } catch {
    throw new SourceUrlError("Enter a valid public website URL.");
  }

  if (url.protocol !== "https:" && url.protocol !== "http:") throw new SourceUrlError("Only HTTP and HTTPS source URLs are supported.");
  if (url.username || url.password) throw new SourceUrlError("URLs cannot include embedded credentials.");
  if (url.port && url.port !== "80" && url.port !== "443") throw new SourceUrlError("Only standard web ports are supported.");

  const hostname = url.hostname.toLowerCase().replace(/\.$/, "");
  if (!hostname || hostname === "localhost" || !hostname.includes(".") || blockedHostSuffixes.some((suffix) => hostname.endsWith(suffix))) {
    throw new SourceUrlError("The source host must be a public internet hostname.");
  }

  if (isIP(hostname)) {
    if (!isPublicAddress(hostname)) throw new SourceUrlError("Private, reserved, and local network addresses are not allowed.");
    return url;
  }

  let addresses: Address[];
  try {
    addresses = await resolver(hostname);
  } catch {
    throw new SourceUrlError("The source host could not be resolved.");
  }
  if (addresses.length === 0 || addresses.some(({ address }) => !isPublicAddress(address))) {
    throw new SourceUrlError("The source host resolves to a private, reserved, or local network address.");
  }
  return url;
}
