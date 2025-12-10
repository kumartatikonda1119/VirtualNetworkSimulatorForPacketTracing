// src/routerEngine.js

/**
 * Convert IPv4 string to 32-bit integer.
 */
export function ipToInt(ip) {
  const parts = ip.split(".");
  if (parts.length !== 4) {
    throw new Error(`Invalid IP: ${ip}`);
  }
  let result = 0;
  for (const p of parts) {
    const n = Number(p);
    if (!Number.isInteger(n) || n < 0 || n > 255) {
      throw new Error(`Invalid IP part '${p}' in ${ip}`);
    }
    result = (result << 8) + n;
  }
  return result >>> 0; // ensure unsigned
}

/**
 * Parse CIDR like "192.168.1.0/24"
 * Returns { networkInt, prefixLength, maskInt }
 */
export function parseCidr(cidr) {
  const [ip, prefixStr] = cidr.split("/");
  const prefixLength = Number(prefixStr);
  if (
    !Number.isInteger(prefixLength) ||
    prefixLength < 0 ||
    prefixLength > 32
  ) {
    throw new Error(`Invalid CIDR prefix length in '${cidr}'`);
  }

  const ipInt = ipToInt(ip);

  const maskInt =
    prefixLength === 0 ? 0 : (0xffffffff << (32 - prefixLength)) >>> 0;

  const networkInt = ipInt & maskInt;

  return { networkInt, prefixLength, maskInt };
}

/**
 * Find best route using longest prefix match.
 *
 * routingConfig format:
 * {
 *   routes: [
 *     {
 *       name: "Router-Default",
 *       destination: "0.0.0.0/0",
 *       nextHop: "10.0.0.1",
 *       interface: "eth0"
 *     },
 *     ...
 *   ]
 * }
 *
 * @param {string} destinationIp
 * @param {object} routingConfig
 * @param {Array} trace
 * @returns {object|null} bestRoute
 */
export function findBestRoute(destinationIp, routingConfig, trace) {
  if (
    !routingConfig ||
    !Array.isArray(routingConfig.routes) ||
    routingConfig.routes.length === 0
  ) {
    trace.push({
      location: "Routing Engine",
      action: "No routing configuration available",
    });
    return null;
  }

  const destInt = ipToInt(destinationIp);
  let bestRoute = null;
  let bestPrefix = -1;

  trace.push({
    location: "Routing Engine",
    action: `Starting longest prefix match for destination ${destinationIp}`,
  });

  for (const route of routingConfig.routes) {
    try {
      const { networkInt, prefixLength, maskInt } = parseCidr(
        route.destination
      );
      const destNetwork = destInt & maskInt;

      if (destNetwork === networkInt) {
        // this route matches
        if (prefixLength > bestPrefix) {
          bestPrefix = prefixLength;
          bestRoute = { ...route, prefixLength };
        }
      }
    } catch (err) {
      trace.push({
        location: "Routing Engine",
        action: `Skipping invalid route destination '${route.destination}': ${err.message}`,
      });
    }
  }

  if (!bestRoute) {
    trace.push({
      location: "Routing Engine",
      action: `No route found for destination ${destinationIp} (no matching CIDR)`,
    });
    return null;
  }

  trace.push({
    location: "Routing Engine",
    action: `Selected route '${
      bestRoute.name || "unnamed"
    }' for ${destinationIp} with prefix ${bestRoute.destination} (/${
      bestRoute.prefixLength
    }), nextHop=${bestRoute.nextHop}, interface=${bestRoute.interface}`,
  });

  return bestRoute;
}
