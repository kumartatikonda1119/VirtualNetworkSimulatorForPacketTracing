# Virtual Network Packet Tracer Simulator

An API-driven tool that simulates the journey of a network packet through a configurable virtual network.

It models:

- DNS resolution (A + CNAME)
- IP routing with **longest prefix match**
- TTL (Time-To-Live) decrementing at each router hop
- Firewall decisions based on ordered rules (allow/deny)

Each request returns a **hop-by-hop JSON trace** describing what happened to the packet at every stage (DNS, routing, firewall, delivery/error).

---

## 🛠 Tech Stack

- Node.js
- Express
- ES Modules (JavaScript)
- JSON-based configuration for DNS, routing, and firewall

---

## 🚀 Setup & Run

### 1. Clone the repository

```bash
git clone https://github.com/<your-username>/<your-repo-name>.git
cd <your-repo-name>
2. Install dependencies
bash
Copy code
npm install
3. Run the application
Development:

bash
Copy code
npm run dev
or normal run:

bash
Copy code
npm start
The server runs at:

text
Copy code
http://localhost:4000
4. Health check
http
Copy code
GET http://localhost:4000/
Example response:

json
Copy code
{ "status": "ok", "message": "Packet Tracer API running" }
📁 Project Structure
text
Copy code
.
├── src
│   ├── server.js          # Express app, /trace endpoint
│   ├── tracer.js          # Orchestrates DNS → Routing → Firewall
│   ├── dnsResolver.js     # A + CNAME resolution logic
│   ├── routerEngine.js    # Longest prefix match, TTL handling
│   ├── firewall.js        # Ordered rule processing (allow/deny)
│   └── configLoader.js    # Loads scenario configs from /config
├── config
│   ├── scenario-basic.json
│   └── scenario-complex.json
└── README.md
scenario-basic.json – simple DNS, routing, and firewall rules.

scenario-complex.json – demonstrates NXDOMAIN, no-route, TTL expiry, and stricter firewall behavior.

🔌 /trace API
Endpoint
http
Copy code
POST /trace
Content-Type: application/json
Request Body
json
Copy code
{
  "sourceIp": "10.0.0.5",
  "destination": "example.com",
  "destinationPort": 80,
  "protocol": "TCP",
  "ttl": 5,
  "scenario": "basic"
}
Fields
sourceIp (string, required)
Source IPv4 address of the packet.

destination (string, required)
Destination hostname or IPv4 address.

If hostname → resolved via DNS config

If IP address → DNS is skipped

destinationPort (number, required)
Destination port (e.g., 80, 22, 8080, 53).

protocol (string, required)
"TCP" or "UDP" (case-insensitive).

ttl (number, required)
Initial Time-To-Live value. Decremented at each router hop.
If it reaches 0, the trace ends with "ttl_exceeded".

scenario (string, optional)
Selects which configuration to use:

"basic" (default if omitted)

"complex"

Response Format
All responses share this basic shape:

json
Copy code
{
  "success": true,
  "finalStatus": "delivered",
  "destinationIp": "192.168.1.10",
  "remainingTtl": 4,
  "trace": [
    {
      "location": "DNS Resolver",
      "action": "Resolved 'example.com' to 192.168.1.10 (A record)"
    }
    // ...
  ]
}
success – true if delivered, false if blocked/failed.

finalStatus – one of:

"delivered"

"firewall_blocked"

"nxdomain"

"no_route_to_host"

"ttl_exceeded"

"scenario_load_error"

"dns_error"

destinationIp – final resolved IP (if DNS succeeded).

remainingTtl – TTL after the simulated router hop.

blockedByRuleId – present when blocked by firewall.

trace – ordered array of steps; each step has:

location (e.g., "DNS Resolver", "Router-LAN", "Firewall", "Destination")

action – human-readable description of what happened.

✅ Example: Successful Trace (scenario-basic)
Request

json
Copy code
{
  "sourceIp": "10.0.0.5",
  "destination": "example.com",
  "destinationPort": 80,
  "protocol": "TCP",
  "ttl": 5,
  "scenario": "basic"
}
Response (simplified)

json
Copy code
{
  "success": true,
  "finalStatus": "delivered",
  "destinationIp": "192.168.1.10",
  "remainingTtl": 4,
  "trace": [
    { "location": "API Gateway", "action": "Received packet from 10.0.0.5 to example.com:80 using TCP, TTL=5" },
    { "location": "Config Loader", "action": "Loaded scenario 'basic' (Basic scenario with simple DNS, routing and firewall rules)" },
    { "location": "DNS Resolver", "action": "Starting DNS resolution for 'example.com'" },
    { "location": "DNS Resolver", "action": "Resolved 'example.com' to 192.168.1.10 (A record)" },
    { "location": "Routing Engine", "action": "Starting longest prefix match for destination 192.168.1.10" },
    { "location": "Routing Engine", "action": "Selected route 'Router-LAN' for 192.168.1.10 with prefix 192.168.1.0/24 (/24), nextHop=192.168.0.1, interface=eth1" },
    { "location": "Router-LAN", "action": "Forwarded packet towards 192.168.1.10 via nextHop 192.168.0.1 on eth1, TTL now 4" },
    { "location": "Firewall", "action": "Starting firewall evaluation for packet 10.0.0.5 → 192.168.1.10:80 (TCP) with 2 rules" },
    { "location": "Firewall", "action": "Rule #1 matched: action=allow, protocol=TCP, source=0.0.0.0/0, destPort=80" },
    { "location": "Firewall", "action": "Packet allowed by rule #1" },
    { "location": "Destination", "action": "Packet delivered to 192.168.1.10:80 over TCP with remaining TTL=4" }
  ]
}
🚫 Example: Blocked by Firewall (scenario-basic)
Request

json
Copy code
{
  "sourceIp": "10.0.0.5",
  "destination": "example.com",
  "destinationPort": 22,
  "protocol": "TCP",
  "ttl": 5,
  "scenario": "basic"
}
Response (simplified)

json
Copy code
{
  "success": false,
  "finalStatus": "firewall_blocked",
  "destinationIp": "192.168.1.10",
  "remainingTtl": 4,
  "blockedByRuleId": 2,
  "trace": [
    { "location": "API Gateway", "action": "Received packet from 10.0.0.5 to example.com:22 using TCP, TTL=5" },
    { "location": "Config Loader", "action": "Loaded scenario 'basic' (Basic scenario with simple DNS, routing and firewall rules)" },
    { "location": "DNS Resolver", "action": "Starting DNS resolution for 'example.com'" },
    { "location": "DNS Resolver", "action": "Resolved 'example.com' to 192.168.1.10 (A record)" },
    { "location": "Routing Engine", "action": "Starting longest prefix match for destination 192.168.1.10" },
    { "location": "Routing Engine", "action": "Selected route 'Router-LAN' for 192.168.1.10 with prefix 192.168.1.0/24 (/24), nextHop=192.168.0.1, interface=eth1" },
    { "location": "Router-LAN", "action": "Forwarded packet towards 192.168.1.10 via nextHop 192.168.0.1 on eth1, TTL now 4" },
    { "location": "Firewall", "action": "Starting firewall evaluation for packet 10.0.0.5 → 192.168.1.10:22 (TCP) with 2 rules" },
    { "location": "Firewall", "action": "Rule #2 matched: action=deny, protocol=TCP, source=0.0.0.0/0, destPort=22" },
    { "location": "Firewall", "action": "Packet blocked by rule #2" }
  ]
}
⚠️ Error Scenarios (scenario-complex)
The scenario-complex.json configuration is designed to demonstrate common network failure modes.

1. NXDOMAIN (Non-Existent Domain)
Request

json
Copy code
{
  "sourceIp": "10.0.0.5",
  "destination": "doesnotexist.internal",
  "destinationPort": 8080,
  "protocol": "TCP",
  "ttl": 5,
  "scenario": "complex"
}
Response (simplified)

json
Copy code
{
  "success": false,
  "finalStatus": "nxdomain",
  "trace": [
    { "location": "DNS Resolver", "action": "Starting DNS resolution for 'doesnotexist.internal'" },
    { "location": "DNS Resolver", "action": "NXDOMAIN: No A or CNAME record found for 'doesnotexist.internal'" }
  ]
}
2. No Route to Host
Request

json
Copy code
{
  "sourceIp": "10.0.0.5",
  "destination": "8.8.8.8",
  "destinationPort": 80,
  "protocol": "TCP",
  "ttl": 5,
  "scenario": "complex"
}
Response (simplified)

json
Copy code
{
  "success": false,
  "finalStatus": "no_route_to_host",
  "destinationIp": "8.8.8.8",
  "trace": [
    { "location": "Routing Engine", "action": "Starting longest prefix match for destination 8.8.8.8" },
    { "location": "Routing Engine", "action": "No route found for destination 8.8.8.8 (no matching CIDR)" },
    { "location": "Routing Engine", "action": "Destination unreachable: no route to host for 8.8.8.8" }
  ]
}
3. TTL Exceeded
Request

json
Copy code
{
  "sourceIp": "10.0.0.5",
  "destination": "api.service.internal",
  "destinationPort": 8080,
  "protocol": "TCP",
  "ttl": 1,
  "scenario": "complex"
}
Response (simplified)

json
Copy code
{
  "success": false,
  "finalStatus": "ttl_exceeded",
  "destinationIp": "10.0.1.50",
  "trace": [
    { "location": "Routing Engine", "action": "Starting longest prefix match for destination 10.0.1.50" },
    { "location": "Router-Internal", "action": "Time to Live exceeded while forwarding to 10.0.1.1 via int0" }
  ]
}