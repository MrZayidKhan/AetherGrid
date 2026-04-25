import dotenv from "dotenv";

dotenv.config();
const effectiveRpcUrl = process.env.RPC_URL || "https://rpc-amoy.polygon.technology";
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
  supabaseUrl: process.env.SUPABASE_URL || "",
  supabaseServiceRoleKey: process.env.SUPABASE_SERVICE_ROLE_KEY || "",
  networkName: process.env.NETWORK_NAME || (
    String(effectiveRpcUrl).includes("127.0.0.1")
      ? "Hardhat Local"
      : "Polygon Amoy"
  )
};

export function hasContractConfig() {
  return /^0x[a-fA-F0-9]{40}$/.test(config.contractAddress);
}

export function hasSupabaseConfig() {
  return Boolean(config.supabaseUrl && config.supabaseServiceRoleKey);
}
