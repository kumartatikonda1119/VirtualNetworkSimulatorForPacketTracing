import express from "express";
import morgan from "morgan";
import { tracePacket } from "./tracer.js";

const app = express();
const PORT = process.env.PORT || 4000;

// middlewares
app.use(express.json());
app.use(morgan("dev"));

// health check
app.get("/", (req, res) => {
  res.json({ status: "ok", message: "Packet Tracer API running" });
});

/**
 * POST /trace
 * Body:
 * {
 *   "sourceIp": "10.0.0.5",
 *   "destination": "example.com" | "192.168.1.10",
 *   "destinationPort": 80,
 *   "protocol": "TCP",
 *   "ttl": 5,
 *   "scenario": "basic" // optional: choose config file
 * }
 */
app.post("/trace", async (req, res) => {
  try {
    const packet = req.body;

    // basic validation
    const requiredFields = [
      "sourceIp",
      "destination",
      "destinationPort",
      "protocol",
      "ttl",
    ];

    for (const field of requiredFields) {
      if (packet[field] === undefined || packet[field] === null) {
        return res.status(400).json({
          error: `Missing required field: ${field}`,
        });
      }
    }

    const scenario = packet.scenario || "basic";

    const result = await tracePacket(packet, scenario);

    res.json(result);
  } catch (err) {
    console.error("Error in /trace:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

app.listen(PORT, () => {
  console.log(`Packet Tracer API listening on http://localhost:${PORT}`);
});
