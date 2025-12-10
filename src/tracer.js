// src/tracer.js
import { loadScenarioConfig } from "./configLoader.js";
import { isIpv4Address, resolveHostname } from "./dnsResolver.js";
import { findBestRoute } from "./routerEngine.js";
import { evaluateFirewall } from "./firewall.js";

/**
 * Main packet tracing function.
 */
export async function tracePacket(packet, scenarioName) {
  const trace = [];

  trace.push({
    location: "API Gateway",
    action: `Received packet from ${packet.sourceIp} to ${packet.destination}:${packet.destinationPort} using ${packet.protocol}, TTL=${packet.ttl}`,
  });

  // 1) Load scenario config
  let config;
  try {
    config = await loadScenarioConfig(scenarioName);
    trace.push({
      location: "Config Loader",
      action: `Loaded scenario '${scenarioName}' (${
        config.description || "no description"
      })`,
    });
  } catch (err) {
    trace.push({
      location: "Config Loader",
      action: `Failed to load scenario '${scenarioName}': ${err.message}`,
    });

    return {
      success: false,
      finalStatus: "scenario_load_error",
      trace,
    };
  }

  // 2) DNS Resolution
  let destinationIp;
  const dest = packet.destination;

  if (isIpv4Address(dest)) {
    destinationIp = dest;
    trace.push({
      location: "DNS Resolver",
      action: `Destination '${dest}' is already an IP address; skipping DNS lookup`,
    });
  } else {
    try {
      destinationIp = resolveHostname(dest, config.dns, trace);
    } catch (err) {
      const reason = err.message || "DNS_ERROR";
      return {
        success: false,
        finalStatus: reason === "NXDOMAIN" ? "nxdomain" : "dns_error",
        trace,
      };
    }
  }

  // 3) Routing (longest prefix match) + TTL decrement
  let ttl = packet.ttl;

  const bestRoute = findBestRoute(destinationIp, config.routing, trace);

  if (!bestRoute) {
    trace.push({
      location: "Routing Engine",
      action: `Destination unreachable: no route to host for ${destinationIp}`,
    });

    return {
      success: false,
      finalStatus: "no_route_to_host",
      destinationIp,
      trace,
    };
  }

  ttl -= 1;

  if (ttl <= 0) {
    trace.push({
      location: bestRoute.name || "Router",
      action: `Time to Live exceeded while forwarding to ${bestRoute.nextHop} via ${bestRoute.interface}`,
    });

    return {
      success: false,
      finalStatus: "ttl_exceeded",
      destinationIp,
      trace,
    };
  }

  trace.push({
    location: bestRoute.name || "Router",
    action: `Forwarded packet towards ${destinationIp} via nextHop ${bestRoute.nextHop} on ${bestRoute.interface}, TTL now ${ttl}`,
  });

  // 4) Firewall check
  const fwResult = evaluateFirewall(
    packet,
    destinationIp,
    config.firewall,
    trace
  );

  if (fwResult.decision === "deny") {
    return {
      success: false,
      finalStatus: "firewall_blocked",
      destinationIp,
      remainingTtl: ttl,
      blockedByRuleId: fwResult.rule?.id ?? null,
      trace,
    };
  }

  // 5) Final delivery (for this simulation we assume delivery after 1 hop + firewall)
  trace.push({
    location: "Destination",
    action: `Packet delivered to ${destinationIp}:${packet.destinationPort} over ${packet.protocol} with remaining TTL=${ttl}`,
  });

  return {
    success: true,
    finalStatus: "delivered",
    destinationIp,
    remainingTtl: ttl,
    trace,
  };
}
