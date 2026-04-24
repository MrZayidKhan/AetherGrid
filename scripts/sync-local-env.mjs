import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const BACKEND_ENV_PATH = path.join(ROOT, "backend", ".env");
const FRONTEND_ENV_PATH = path.join(ROOT, "frontend", ".env.local");
const DEFAULT_LOCAL_PRIVATE_KEY = "0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80";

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
  const content = `${Object.entries(values)
    .map(([key, value]) => `${key}=${value}`)
    .join("\n")}\n`;
  fs.writeFileSync(filePath, content, "utf8");
}

function ensureContractAddress(contractAddress) {
  if (!/^0x[a-fA-F0-9]{40}$/.test(contractAddress)) {
    throw new Error("Usage: node scripts/sync-local-env.mjs 0xYourLocalContractAddress");
  }
}

const contractAddress = process.argv[2];
ensureContractAddress(contractAddress);

const backendExisting = parseEnvFile(BACKEND_ENV_PATH);
const frontendExisting = parseEnvFile(FRONTEND_ENV_PATH);

const backendEnv = {
  PORT: backendExisting.PORT || "4000",
  CORS_ORIGIN: backendExisting.CORS_ORIGIN || "http://localhost:5173",
  RPC_URL: "http://127.0.0.1:8545",
  CONTRACT_ADDRESS: contractAddress,
  ORACLE_PRIVATE_KEY: DEFAULT_LOCAL_PRIVATE_KEY,
  SUPABASE_URL: backendExisting.SUPABASE_URL || "https://your-project-ref.supabase.co",
  SUPABASE_SERVICE_ROLE_KEY: backendExisting.SUPABASE_SERVICE_ROLE_KEY || "your_supabase_secret_key",
  PINATA_GATEWAY_URL: backendExisting.PINATA_GATEWAY_URL || "https://gateway.pinata.cloud/ipfs",
  NETWORK_NAME: "Hardhat Local"
};

const frontendEnv = {
  VITE_API_URL: frontendExisting.VITE_API_URL || "http://localhost:4000",
  VITE_CONTRACT_ADDRESS: contractAddress,
  VITE_CHAIN_ID: "31337"
};

writeEnvFile(BACKEND_ENV_PATH, backendEnv);
writeEnvFile(FRONTEND_ENV_PATH, frontendEnv);

console.log(`Updated backend/.env with local contract ${contractAddress}`);
console.log(`Updated frontend/.env.local with local contract ${contractAddress}`);
console.log("Using Hardhat default Account #0 as ORACLE_PRIVATE_KEY for local development.");
