import fs from "node:fs";
import path from "node:path";
import { JsonRpcProvider, Interface, ZeroAddress } from "ethers";

const ROOT = process.cwd();
const FRONTEND_ENV_PATH = path.join(ROOT, "frontend", ".env.local");
const ABI = [
  "function fetchUserRECs(address user) view returns ((uint256 id, address owner, uint256 energy, bool isListed, uint256 price, uint256 mintedAt)[] memory)"
];

function parseEnvFile(filePath) {
  if (!fs.existsSync(filePath)) return {};
  return Object.fromEntries(
    fs.readFileSync(filePath, "utf8")
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter((line) => line && !line.startsWith("#") && line.includes("="))
      .map((line) => {
        const idx = line.indexOf("=");
        return [line.slice(0, idx).trim(), line.slice(idx + 1).trim()];
      })
  );
}

async function main() {
  const env = parseEnvFile(FRONTEND_ENV_PATH);
  const contractAddress = process.env.VITE_CONTRACT_ADDRESS || env.VITE_CONTRACT_ADDRESS;
  const rpcUrl = process.env.VITE_RPC_URL || env.VITE_RPC_URL;

  if (!contractAddress) {
    throw new Error("Missing VITE_CONTRACT_ADDRESS.");
  }
  if (!rpcUrl) {
    throw new Error("Missing VITE_RPC_URL.");
  }

  const provider = new JsonRpcProvider(rpcUrl);
  const code = await provider.getCode(contractAddress);
  if (!code || code === "0x") {
    throw new Error(`No contract code found at ${contractAddress}.`);
  }

  const iface = new Interface(ABI);
  const data = iface.encodeFunctionData("fetchUserRECs", [ZeroAddress]);
  const result = await provider.call({ to: contractAddress, data });
  iface.decodeFunctionResult("fetchUserRECs", result);

  process.stdout.write("Contract deployment check passed.\n");
  process.stdout.write(`RPC_URL=${rpcUrl}\n`);
  process.stdout.write(`VITE_CONTRACT_ADDRESS=${contractAddress}\n`);
}

main().catch((error) => {
  process.stderr.write(`[verify-contract] ${error.message}\n`);
  process.exit(1);
});
