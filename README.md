# Virtual Network Packet Tracer Simulator

An API-driven tool that simulates the journey of a network packet through a configurable virtual network.

It models:

- DNS resolution (A + CNAME)
- IP routing with **longest prefix match**
- TTL (Time-To-Live) decrementing at each router hop
- Firewall decisions based on ordered rules

Each request returns a **hop-by-hop trace** of what happened to the packet.

---

## 🛠 Tech Stack

- Node.js
- Express
- Plain JavaScript modules (ESM)
- JSON-based configuration for DNS, routing, and firewall

---

## 🚀 Setup & Run

### 1. Clone the repository

```bash
git clone https://github.com/<your-username>/<your-repo-name>.git
cd <your-repo-name>
npm install
npm run dev
# or
npm start
Server runs at:

arduino
Copy code
http://localhost:4000
Health check:

bash
Copy code
GET http://localhost:4000/
Response:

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
Fields:

sourceIp (string, required): Source IPv4 address

destination (string, required): Destination hostname or IPv4

destinationPort (number, required): Destination port

protocol (string, required): e.g. "TCP" or "UDP"

ttl (number, required): Initial Time-To-Live

scenario (string, optional): Which config to use

"basic" (default)

"complex"

✅ Example: Successful Trace (scenario-basic)
Request:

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
Response (simplified):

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
Request:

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
Response (simplified):

json
Copy code
{
  "success": false,
  "finalStatus": "firewall_blocked",
  "destinationIp": "192.168.1.10",
  "remainingTtl": 4,
  "blockedByRuleId": 2,
  "trace": [
    "...",
    { "location": "Firewall", "action": "Rule #2 matched: action=deny, protocol=TCP, source=0.0.0.0/0, destPort=22" },
    { "location": "Firewall", "action": "Packet blocked by rule #2" }
  ]
}
⚠️ Error Scenarios (scenario-complex)
NXDOMAIN: destination not found in DNS config

No route to host: IP has no matching CIDR route

TTL exceeded: TTL reaches 0 at router hop