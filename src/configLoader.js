// src/configLoader.js
import { readFile } from "fs/promises";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

/**
 * Load scenario configuration from /config directory.
 * @param {string} scenarioName - e.g. "basic" -> scenario-basic.json
 */
export async function loadScenarioConfig(scenarioName) {
  const fileName = `scenario-${scenarioName}.json`;
  const filePath = path.join(__dirname, "..", "config", fileName);

  try {
    const raw = await readFile(filePath, "utf-8");
    const config = JSON.parse(raw);
    return config;
  } catch (err) {
    console.error(`Failed to load scenario config '${scenarioName}':`, err);
    throw new Error(`Scenario '${scenarioName}' not found or invalid`);
  }
}
