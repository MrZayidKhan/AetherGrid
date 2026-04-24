import dotenv from "dotenv";

dotenv.config();
const effectiveRpcUrl = process.env.RPC_URL || process.env.NGROK_PUBLIC_URL || "https://rpc-amoy.polygon.technology";
const corsOriginRaw = process.env.CORS_ORIGIN || "http://localhost:5173";
const corsOrigins = corsOriginRaw
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);

export const config = {
  port: Number(process.env.PORT || 4000),
  corsOrigins,
  rpcUrl: effectiveRpcUrl,
  contractAddress: process.env.CONTRACT_ADDRESS || "",
  oraclePrivateKey: process.env.ORACLE_PRIVATE_KEY || "",
  supabaseUrl: process.env.SUPABASE_URL || "",
  supabaseServiceRoleKey: process.env.SUPABASE_SERVICE_ROLE_KEY || "",
  pinataGatewayUrl: process.env.PINATA_GATEWAY_URL || "https://gateway.pinata.cloud/ipfs",
  networkName: process.env.NETWORK_NAME || (
    String(effectiveRpcUrl).includes("127.0.0.1") || String(effectiveRpcUrl).includes("ngrok")
      ? "Hardhat Local"
      : "Polygon Amoy"
  )
};

export function assertRuntimeConfig() {
  const required = ["contractAddress", "oraclePrivateKey", "supabaseUrl", "supabaseServiceRoleKey"];
  const missing = required.filter((key) => !config[key]);
  if (missing.length) {
    throw new Error(`Missing environment variables: ${missing.join(", ")}`);
  }

  if (!/^0x[a-fA-F0-9]{40}$/.test(config.contractAddress)) {
    throw new Error("CONTRACT_ADDRESS must be a valid 20-byte hex address.");
  }

  if (!/^0x[a-fA-F0-9]{64}$/.test(config.oraclePrivateKey)) {
    throw new Error("ORACLE_PRIVATE_KEY must be 0x followed by 64 hex characters.");
  }

  try {
    new URL(config.supabaseUrl);
  } catch {
    throw new Error("SUPABASE_URL must be a valid URL.");
  }
}
