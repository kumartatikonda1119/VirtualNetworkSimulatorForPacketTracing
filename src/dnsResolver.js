// src/dnsResolver.js

/**
 * Check if string is already an IPv4 address.
 */
export function isIpv4Address(str) {
  const parts = str.split(".");
  if (parts.length !== 4) return false;

  return parts.every((p) => {
    if (!/^\d+$/.test(p)) return false;
    const n = Number(p);
    return n >= 0 && n <= 255;
  });
}

/**
 * Resolve hostname using DNS config (A + CNAME).
 * dnsConfig format:
 * {
 *   records: [
 *     { type: "A", name: "example.com", address: "192.168.1.10" },
 *     { type: "CNAME", name: "www.example.com", alias: "example.com" }
 *   ]
 * }
 *
 * @param {string} hostname
 * @param {object} dnsConfig
 * @param {Array} trace - trace array to push steps into
 * @returns {string} resolved IPv4 address
 * @throws Error if NXDOMAIN or CNAME loop
 */
export function resolveHostname(hostname, dnsConfig, trace) {
  if (!dnsConfig || !Array.isArray(dnsConfig.records)) {
    trace.push({
      location: "DNS Resolver",
      action: `No DNS configuration available; cannot resolve ${hostname}`,
    });
    throw new Error("NXDOMAIN");
  }

  const records = dnsConfig.records;

  const findA = (name) =>
    records.find((r) => r.type === "A" && r.name === name);

  const findCNAME = (name) =>
    records.find((r) => r.type === "CNAME" && r.name === name);

  const visited = new Set();
  let current = hostname;
  let safetyCounter = 0;

  trace.push({
    location: "DNS Resolver",
    action: `Starting DNS resolution for '${hostname}'`,
  });

  while (safetyCounter < 20) {
    safetyCounter++;

    if (visited.has(current)) {
      trace.push({
        location: "DNS Resolver",
        action: `CNAME loop detected while resolving '${hostname}' at '${current}'`,
      });
      throw new Error("CNAME_LOOP");
    }
    visited.add(current);

    const aRecord = findA(current);
    if (aRecord) {
      trace.push({
        location: "DNS Resolver",
        action: `Resolved '${current}' to ${aRecord.address} (A record)`,
      });
      return aRecord.address;
    }

    const cnameRecord = findCNAME(current);
    if (cnameRecord) {
      trace.push({
        location: "DNS Resolver",
        action: `CNAME: '${current}' → '${cnameRecord.alias}'`,
      });
      current = cnameRecord.alias;
      continue;
    }

    // No A or CNAME for this name
    trace.push({
      location: "DNS Resolver",
      action: `NXDOMAIN: No A or CNAME record found for '${current}'`,
    });
    throw new Error("NXDOMAIN");
  }

  trace.push({
    location: "DNS Resolver",
    action: `Resolution for '${hostname}' aborted due to excessive CNAME depth`,
  });
  throw new Error("DNS_DEPTH_EXCEEDED");
}
