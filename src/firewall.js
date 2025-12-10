// src/firewall.js
import { ipToInt, parseCidr } from "./routerEngine.js";

/**
 * Check if an IP is inside a CIDR block.
 * @param {string} ip
 * @param {string} cidr
 * @returns {boolean}
 */
function ipInCidr(ip, cidr) {
  const { networkInt, maskInt } = parseCidr(cidr);
  const ipInt = ipToInt(ip);
  return (ipInt & maskInt) === networkInt;
}

/**
 * Check protocol match.
 * Rule protocol can be "TCP", "UDP", or "ANY".
 */
function protocolMatches(ruleProtocol, packetProtocol) {
  if (!ruleProtocol) return true; // treat missing as ANY
  const rp = ruleProtocol.toUpperCase();
  const pp = (packetProtocol || "").toUpperCase();

  if (rp === "ANY") return true;
  return rp === pp;
}

/**
 * Check destination port or range.
 * Rule can have:
 *  - destinationPort: number
 *  - destinationPortRange: { from: number, to: number } or [from, to]
 */
function portMatches(rule, destPort) {
  if (rule.destinationPort !== undefined) {
    return destPort === rule.destinationPort;
  }

  if (rule.destinationPortRange !== undefined) {
    let from, to;

    if (Array.isArray(rule.destinationPortRange)) {
      [from, to] = rule.destinationPortRange;
    } else {
      from = rule.destinationPortRange.from;
      to = rule.destinationPortRange.to;
    }

    return destPort >= from && destPort <= to;
  }

  // If no port specified in rule, treat as "any port"
  return true;
}

/**
 * Evaluate firewall rules for a packet.
 *
 * firewallConfig format:
 * {
 *   rules: [
 *     {
 *       id: 1,
 *       action: "allow" | "deny",
 *       protocol: "TCP" | "UDP" | "ANY",
 *       source: "0.0.0.0/0",
 *       destinationPort: 80,
 *       // or destinationPortRange: [1000,2000] or {from:1000,to:2000}
 *     },
 *     ...
 *   ]
 * }
 *
 * @returns {object} { decision: "allow" | "deny", rule: matchedRuleOrNull }
 */
export function evaluateFirewall(packet, destinationIp, firewallConfig, trace) {
  if (!firewallConfig || !Array.isArray(firewallConfig.rules)) {
    trace.push({
      location: "Firewall",
      action: "No firewall configuration found; default allow",
    });
    return { decision: "allow", rule: null };
  }

  const rules = firewallConfig.rules;
  const srcIp = packet.sourceIp;
  const destPort = packet.destinationPort;
  const protocol = packet.protocol;

  trace.push({
    location: "Firewall",
    action: `Starting firewall evaluation for packet ${srcIp} → ${destinationIp}:${destPort} (${protocol}) with ${rules.length} rules`,
  });

  for (const rule of rules) {
    const ruleId = rule.id ?? "unknown";

    // Protocol check
    if (!protocolMatches(rule.protocol, protocol)) {
      continue;
    }

    // Source IP check
    if (rule.source) {
      try {
        if (!ipInCidr(srcIp, rule.source)) {
          continue;
        }
      } catch (err) {
        trace.push({
          location: "Firewall",
          action: `Skipping invalid rule #${ruleId} source '${rule.source}': ${err.message}`,
        });
        continue;
      }
    }

    // Destination port check
    if (!portMatches(rule, destPort)) {
      continue;
    }

    // Rule matches
    trace.push({
      location: "Firewall",
      action: `Rule #${ruleId} matched: action=${rule.action}, protocol=${
        rule.protocol
      }, source=${rule.source}, destPort=${
        rule.destinationPort ??
        JSON.stringify(rule.destinationPortRange) ??
        "any"
      }`,
    });

    const decision =
      (rule.action || "deny").toLowerCase() === "allow" ? "allow" : "deny";

    if (decision === "deny") {
      trace.push({
        location: "Firewall",
        action: `Packet blocked by rule #${ruleId}`,
      });
    } else {
      trace.push({
        location: "Firewall",
        action: `Packet allowed by rule #${ruleId}`,
      });
    }

    return { decision, rule };
  }

  // No rule matched -> default deny
  trace.push({
    location: "Firewall",
    action: "No firewall rule matched; default action = deny",
  });

  return { decision: "deny", rule: null };
}
