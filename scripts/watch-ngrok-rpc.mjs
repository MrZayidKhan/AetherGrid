import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const BACKEND_ENV_PATH = path.join(ROOT, "backend", ".env");
const NGROK_API_URL = process.env.NGROK_API_URL || "http://127.0.0.1:4040/api/tunnels";
const POLL_MS = Number(process.env.NGROK_POLL_MS || 3000);
const ONCE = process.argv.includes("--once");

function parseEnvFile(filePath) {
  if (!fs.existsSync(filePath)) return {};
  const content = fs.readFileSync(filePath, "utf8");
  return Object.fromEntries(
    content
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter((line) => line && !line.startsWith("#") && line.includes("="))
      .map((line) => {
        const index = line.indexOf("=");
        const key = line.slice(0, index).trim();
        const value = line.slice(index + 1).trim();
        return [key, value];
      })
  );
}

function writeEnvFile(filePath, values) {
  const lines = Object.entries(values).map(([key, value]) => `${key}=${value}`);
  fs.writeFileSync(filePath, `${lines.join("\n")}\n`, "utf8");
}

function resolveRpcTunnel(tunnels) {
  const byTarget = tunnels.find((tunnel) =>
    String(tunnel?.config?.addr || "").includes("8545")
  );
  if (byTarget?.public_url) return byTarget.public_url;

  const httpsTunnel = tunnels.find((tunnel) => tunnel?.proto === "https");
  if (httpsTunnel?.public_url) return httpsTunnel.public_url;

  const tcpTunnel = tunnels.find((tunnel) => tunnel?.proto === "tcp");
  if (tcpTunnel?.public_url) return tcpTunnel.public_url;

  return null;
}

async function readNgrokRpcUrl() {
  const response = await fetch(NGROK_API_URL);
  if (!response.ok) {
    throw new Error(`ngrok API request failed: ${response.status}`);
  }
  const body = await response.json();
  const tunnels = Array.isArray(body?.tunnels) ? body.tunnels : [];
  if (!tunnels.length) {
    throw new Error("No ngrok tunnels found.");
  }
  const rpcUrl = resolveRpcTunnel(tunnels);
  if (!rpcUrl) {
    throw new Error("Could not find an ngrok tunnel URL to use as RPC_URL.");
  }
  return rpcUrl;
}

function ensureBackendEnvShape(existingEnv) {
  return {
    PORT: existingEnv.PORT || "4000",
    CORS_ORIGIN: existingEnv.CORS_ORIGIN || "http://localhost:5173",
    RPC_URL: existingEnv.RPC_URL || "http://127.0.0.1:8545",
    CONTRACT_ADDRESS: existingEnv.CONTRACT_ADDRESS || "",
    ORACLE_PRIVATE_KEY: existingEnv.ORACLE_PRIVATE_KEY || "",
    SUPABASE_URL: existingEnv.SUPABASE_URL || "",
    SUPABASE_SERVICE_ROLE_KEY: existingEnv.SUPABASE_SERVICE_ROLE_KEY || "",
    PINATA_GATEWAY_URL: existingEnv.PINATA_GATEWAY_URL || "https://gateway.pinata.cloud/ipfs",
    NETWORK_NAME: existingEnv.NETWORK_NAME || "Hardhat Local (ngrok)"
  };
}

function log(msg) {
  process.stdout.write(`[ngrok-sync] ${msg}\n`);
}

function updateBackendRpcUrl(nextRpcUrl) {
  const existing = parseEnvFile(BACKEND_ENV_PATH);
  const nextEnv = ensureBackendEnvShape(existing);
  if (nextEnv.RPC_URL === nextRpcUrl) return false;
  nextEnv.RPC_URL = nextRpcUrl;
  if (!nextEnv.NETWORK_NAME || nextEnv.NETWORK_NAME === "Hardhat Local") {
    nextEnv.NETWORK_NAME = "Hardhat Local (ngrok)";
  }
  writeEnvFile(BACKEND_ENV_PATH, nextEnv);
  return true;
}

async function runOnce() {
  try {
    const rpcUrl = await readNgrokRpcUrl();
    const changed = updateBackendRpcUrl(rpcUrl);
    if (changed) {
      log(`Updated backend/.env RPC_URL -> ${rpcUrl}`);
      log("Restart backend service to apply the new RPC URL.");
    } else {
      log(`RPC_URL already up to date (${rpcUrl})`);
    }
  } catch (error) {
    log(`Waiting for ngrok... ${error.message}`);
  }
}

if (ONCE) {
  await runOnce();
  process.exit(0);
}

log(`Watching ngrok API at ${NGROK_API_URL}`);
log(`Polling every ${POLL_MS}ms`);
while (true) {
  await runOnce();
  await new Promise((resolve) => setTimeout(resolve, POLL_MS));
}
