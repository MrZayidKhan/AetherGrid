import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const NGROK_API_URL = process.env.NGROK_API_URL || "http://127.0.0.1:4040/api/tunnels";
const DEPLOYMENT_PATH = path.join(ROOT, ".deployment", "localhost.json");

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

async function getRpcUrl() {
  const response = await fetch(NGROK_API_URL);
  if (!response.ok) {
    throw new Error(`ngrok API request failed: ${response.status}`);
  }
  const body = await response.json();
  const tunnels = Array.isArray(body?.tunnels) ? body.tunnels : [];
  const rpcUrl = resolveRpcTunnel(tunnels);
  if (!rpcUrl) {
    throw new Error("Could not find an ngrok RPC tunnel for port 8545.");
  }
  return rpcUrl;
}

function getContractAddress() {
  if (!fs.existsSync(DEPLOYMENT_PATH)) {
    throw new Error("Missing .deployment/localhost.json. Deploy locally first.");
  }
  const deployment = JSON.parse(fs.readFileSync(DEPLOYMENT_PATH, "utf8"));
  if (!deployment?.contractAddress) {
    throw new Error("Deployment record does not contain contractAddress.");
  }
  return deployment.contractAddress;
}

async function main() {
  const contractAddress = getContractAddress();
  const rpcUrl = await getRpcUrl();

  process.stdout.write("Add these values to Vercel frontend env vars:\n\n");
  process.stdout.write(`VITE_CONTRACT_ADDRESS=${contractAddress}\n`);
  process.stdout.write("VITE_CHAIN_ID=31337\n");
  process.stdout.write(`VITE_RPC_URL=${rpcUrl}\n`);
  process.stdout.write("\nRedeploy Vercel after updating them.\n");
}

main().catch((error) => {
  process.stderr.write(`[ngrok-vercel-env] ${error.message}\n`);
  process.exit(1);
});
