import { BrowserProvider, Contract, Interface, JsonRpcProvider, ZeroAddress, formatEther, parseEther } from "ethers";

export const AETHERGRID_ABI = [
  "event REC_Minted(uint256 indexed recId, address indexed owner, uint256 energy, uint256 mintedAt)",
  "event REC_Listed(uint256 indexed recId, address indexed owner, uint256 price)",
  "event REC_Sold(uint256 indexed recId, address indexed seller, address indexed buyer, uint256 price)",
  "event REC_MetadataAttached(uint256 indexed recId, string plant, string location, string sourceType, uint256 timestamp)",
  "event REC_FractionSold(uint256 indexed sourceRecId, uint256 indexed buyerRecId, address indexed seller, address buyer, uint256 amount, uint256 pricePerUnit, uint256 totalPrice)",
  "function mintREC(uint256 energy) external returns (uint256)",
  "function mintREC(uint256 energy, string plant, string location, string sourceType) external returns (uint256)",
  "function listREC(uint256 recId, uint256 price) external",
  "function buyREC(uint256 recId) external payable",
  "function buyREC(uint256 recId, uint256 amount) external payable",
  "function fetchUserRECs(address user) view returns ((uint256 id, address owner, uint256 energy, bool isListed, uint256 price, uint256 mintedAt, string plant, string location, string sourceType, uint256 timestamp, uint256 totalEnergy, uint256 availableEnergy, uint256 pricePerUnit, uint256 parentRecId)[] memory)",
  "function fetchListedRECs() view returns ((uint256 id, address owner, uint256 energy, bool isListed, uint256 price, uint256 mintedAt, string plant, string location, string sourceType, uint256 timestamp, uint256 totalEnergy, uint256 availableEnergy, uint256 pricePerUnit, uint256 parentRecId)[] memory)",
  "function fetchKnownUsers() view returns (address[] memory)",
  "function getAllRECIds() view returns (uint256[] memory)",
  "function totalMinted() view returns (uint256)",
  "function totalSold() view returns (uint256)",
  "function totalVolume() view returns (uint256)",
  "function totalTransactions() view returns (uint256)",
  "function totalEnergyTraded() view returns (uint256)",
  "function recs(uint256 recId) view returns (uint256 id, address owner, uint256 energy, bool isListed, uint256 price, uint256 mintedAt, string plant, string location, string sourceType, uint256 timestamp, uint256 totalEnergy, uint256 availableEnergy, uint256 pricePerUnit, uint256 parentRecId)"
];

export const CONTRACT_ADDRESS = import.meta.env.VITE_CONTRACT_ADDRESS;
export const API_URL = import.meta.env.VITE_API_URL || "http://localhost:4000";
const CONFIGURED_CHAIN_ID = Number(import.meta.env.VITE_CHAIN_ID || 80002);
const ADMIN_ADDRESSES = String(import.meta.env.VITE_ADMIN_ADDRESSES || "")
  .split(",")
  .map((value) => value.trim().toLowerCase())
  .filter(Boolean);

const CHAIN_CONFIG = {
  80002: {
    chainId: 80002,
    chainIdHex: "0x13882",
    chainName: "Polygon Amoy",
    rpcUrl: import.meta.env.VITE_RPC_URL || "https://rpc-amoy.polygon.technology",
    nativeCurrency: { name: "POL", symbol: "POL", decimals: 18 },
    blockExplorerUrls: ["https://amoy.polygonscan.com"]
  },
  31337: {
    chainId: 31337,
    chainIdHex: "0x7a69",
    chainName: "Hardhat Local",
    rpcUrl: import.meta.env.VITE_RPC_URL || "http://127.0.0.1:8545",
    nativeCurrency: { name: "ETH", symbol: "ETH", decimals: 18 },
    blockExplorerUrls: []
  }
};

function getTargetChain() {
  return CHAIN_CONFIG[CONFIGURED_CHAIN_ID] || CHAIN_CONFIG[80002];
}

export function getConfiguredChain() {
  return getTargetChain();
}

export function shortChainLabel(chainId) {
  return CHAIN_CONFIG[chainId]?.chainName || `Chain ${chainId}`;
}

export function getAdminAddresses() {
  return ADMIN_ADDRESSES;
}

export function isAdminAddress(address) {
  return !!address && ADMIN_ADDRESSES.includes(address.toLowerCase());
}

export async function ensureTargetChain() {
  if (!window.ethereum) throw new Error("MetaMask is not installed");
  const target = getTargetChain();
  const current = await window.ethereum.request({ method: "eth_chainId" });
  if (current === target.chainIdHex) return;

  try {
    await window.ethereum.request({
      method: "wallet_switchEthereumChain",
      params: [{ chainId: target.chainIdHex }]
    });
  } catch (error) {
    if (error.code !== 4902) throw error;
    await window.ethereum.request({
      method: "wallet_addEthereumChain",
      params: [{
        chainId: target.chainIdHex,
        chainName: target.chainName,
        nativeCurrency: target.nativeCurrency,
        rpcUrls: [target.rpcUrl],
        ...(target.blockExplorerUrls.length ? { blockExplorerUrls: target.blockExplorerUrls } : {})
      }]
    });
  }
}

export async function connectWallet() {
  if (!window.ethereum) throw new Error("MetaMask is not installed");
  await ensureTargetChain();
  const accounts = await window.ethereum.request({ method: "eth_requestAccounts" });
  return accounts[0] || "";
}

export function getReadProvider() {
  return new JsonRpcProvider(getTargetChain().rpcUrl);
}

export function getReadContract() {
  if (!CONTRACT_ADDRESS) throw new Error("VITE_CONTRACT_ADDRESS is not configured");
  return new Contract(CONTRACT_ADDRESS, AETHERGRID_ABI, getReadProvider());
}

export async function getSignerContract() {
  if (!window.ethereum) throw new Error("MetaMask is not installed");
  if (!CONTRACT_ADDRESS) throw new Error("VITE_CONTRACT_ADDRESS is not configured");
  await ensureTargetChain();
  const provider = new BrowserProvider(window.ethereum);
  const signer = await provider.getSigner();
  return new Contract(CONTRACT_ADDRESS, AETHERGRID_ABI, signer);
}

export function toWei(value) {
  return parseEther(String(value || "0"));
}

export function toEth(value) {
  try {
    return formatEther(value ?? 0n);
  } catch {
    return "0";
  }
}

export function formatContractError(error) {
  const message = String(error?.shortMessage || error?.message || error);
  if (message.includes("Cannot buy own REC")) {
    return "You cannot buy your own REC. Switch to a different wallet.";
  }
  if (message.includes("Incorrect payment")) {
    return "Incorrect payment amount. Refresh pricing and try again.";
  }
  if (message.includes("REC is not listed")) {
    return "This REC is no longer listed.";
  }
  if (message.includes("Amount exceeds available")) {
    return "Requested amount exceeds the listed energy.";
  }
  if (message.includes("Only owner can list")) {
    return "Only the REC owner can list this lot.";
  }
  if (message.includes("user rejected") || message.includes("User denied")) {
    return "Transaction was cancelled in MetaMask.";
  }
  return message;
}

export async function probeContractCompatibility() {
  if (!CONTRACT_ADDRESS) {
    return {
      ok: false,
      error: "Missing VITE_CONTRACT_ADDRESS."
    };
  }

  try {
    const provider = getReadProvider();
    const code = await provider.getCode(CONTRACT_ADDRESS);
    if (!code || code === "0x") {
      return {
        ok: false,
        error: `No contract code found at ${CONTRACT_ADDRESS} on ${getTargetChain().chainName}. Deploy the latest contract to this chain and update VITE_CONTRACT_ADDRESS.`
      };
    }
    const iface = new Interface(AETHERGRID_ABI);
    const data = iface.encodeFunctionData("fetchUserRECs", [ZeroAddress]);
    const result = await provider.call({ to: CONTRACT_ADDRESS, data });
    if (result === "0x") {
      return {
        ok: false,
        error: "Configured contract does not implement fetchUserRECs(address). Redeploy the latest contract and update VITE_CONTRACT_ADDRESS."
      };
    }
    iface.decodeFunctionResult("fetchUserRECs", result);
    return { ok: true, error: "" };
  } catch (error) {
    return {
      ok: false,
      error: error?.message || "Contract compatibility probe failed."
    };
  }
}
