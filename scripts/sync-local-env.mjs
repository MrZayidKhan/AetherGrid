import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const BACKEND_ENV_PATH = path.join(ROOT, "backend", ".env");
const FRONTEND_ENV_PATH = path.join(ROOT, "frontend", ".env.local");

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
  ...backendExisting,
  PORT: backendExisting.PORT || "4000",
  CORS_ORIGIN: backendExisting.CORS_ORIGIN || "http://localhost:5173",
  RPC_URL: "http://127.0.0.1:8545",
  CONTRACT_ADDRESS: contractAddress,
  NETWORK_NAME: "Hardhat Local"
};

const frontendEnv = {
  ...frontendExisting,
  VITE_API_URL: `http://localhost:${backendEnv.PORT}`,
  VITE_CONTRACT_ADDRESS: contractAddress,
  VITE_CHAIN_ID: "31337",
  VITE_RPC_URL: "http://127.0.0.1:8545",
  VITE_ADMIN_ADDRESSES: frontendExisting.VITE_ADMIN_ADDRESSES || "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266"
};

writeEnvFile(BACKEND_ENV_PATH, backendEnv);
writeEnvFile(FRONTEND_ENV_PATH, frontendEnv);

console.log(`Updated backend/.env with local contract ${contractAddress}`);
console.log(`Updated frontend/.env.local with local contract ${contractAddress}`);
