import { BrowserProvider, Contract, formatEther, parseEther } from "ethers";

export const AETHERGRID_ABI = [
  "event REC_Minted(uint256 indexed tokenId, address indexed owner, uint256 energyAmount, string location, uint256 timestamp)",
  "event REC_Listed(uint256 indexed tokenId, address indexed owner, uint256 price)",
  "event REC_Sold(uint256 indexed tokenId, address indexed seller, address indexed buyer, uint256 price)",
  "event RoleUpdated(address indexed user, uint8 indexed role)",
  "function listREC(uint256 tokenId, uint256 price) external",
  "function buyREC(uint256 tokenId) external payable",
  "function mintREC(uint256 energyAmount, string location) external returns (uint256)",
  "function registerAsProducer() external",
  "function registerAsBuyer() external",
  "function setRole(address user, uint8 role) external",
  "function roles(address user) view returns (uint8)",
  "function recs(uint256 tokenId) view returns (address owner, uint256 energyAmount, string location, uint256 timestamp, bool listed, bool exists)",
  "function listings(uint256 tokenId) view returns (address seller, uint256 price, bool active)",
  "function fetchUserRECs(address user) view returns (uint256[] memory)",
  "function fetchMarketplaceRECs() view returns (uint256[] memory)",
  "function getRECDetails(uint256 tokenId) view returns (tuple(address owner, uint256 energyAmount, string location, uint256 timestamp, bool listed, bool exists))",
  "function getAllUsers() view returns (address[] memory)",
  "function userRecCount(address user) view returns (uint256)",
  "function totalMinted() view returns (uint256)",
  "function totalSold() view returns (uint256)",
  "function totalVolumeTraded() view returns (uint256)",
  "function getTradeHistory() view returns (tuple(uint256 tokenId, address seller, address buyer, uint256 price, uint256 timestamp)[] memory)",
  "function getHistory() view returns (tuple(uint8 actionType, uint256 tokenId, address actor, address counterparty, uint256 amount, uint256 timestamp)[] memory)"
];

export const CONTRACT_ADDRESS = import.meta.env.VITE_CONTRACT_ADDRESS;
export const API_URL = import.meta.env.VITE_API_URL || "http://localhost:4000";
const CONFIGURED_CHAIN_ID = Number(import.meta.env.VITE_CHAIN_ID || 80002);
let pendingWalletRequest = null;

const CHAIN_CONFIG = {
  80002: {
    chainId: 80002,
    chainIdHex: "0x13882",
    chainName: "Polygon Amoy",
    nativeCurrency: { name: "POL", symbol: "POL", decimals: 18 },
    rpcUrls: ["https://rpc-amoy.polygon.technology"],
    blockExplorerUrls: ["https://amoy.polygonscan.com"]
  },
  31337: {
    chainId: 31337,
    chainIdHex: "0x7a69",
    chainName: "Hardhat Local",
    nativeCurrency: { name: "ETH", symbol: "ETH", decimals: 18 },
    rpcUrls: ["http://127.0.0.1:8545"],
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

export async function ensureTargetChain() {
  if (!window.ethereum) throw new Error("MetaMask is not installed");
  const targetChain = getTargetChain();
  const chainId = await window.ethereum.request({ method: "eth_chainId" });
  if (chainId === targetChain.chainIdHex) return;
  try {
    await window.ethereum.request({
      method: "wallet_switchEthereumChain",
      params: [{ chainId: targetChain.chainIdHex }]
    });
  } catch (error) {
    if (error.code !== 4902) throw error;
    const addChainParams = {
      chainId: targetChain.chainIdHex,
      chainName: targetChain.chainName,
      nativeCurrency: targetChain.nativeCurrency,
      rpcUrls: targetChain.rpcUrls,
      ...(targetChain.blockExplorerUrls?.length ? { blockExplorerUrls: targetChain.blockExplorerUrls } : {})
    };
    await window.ethereum.request({
      method: "wallet_addEthereumChain",
      params: [addChainParams]
    });
  }
}

export async function connectWallet() {
  if (!window.ethereum) throw new Error("MetaMask is not installed");
  if (pendingWalletRequest) return pendingWalletRequest;
  pendingWalletRequest = (async () => {
    await ensureTargetChain();
    const accounts = await window.ethereum.request({ method: "eth_requestAccounts" });
    return accounts[0];
  })();
  try {
    return await pendingWalletRequest;
  } finally {
    pendingWalletRequest = null;
  }
}

export async function getSignerContract() {
  if (!CONTRACT_ADDRESS) throw new Error("VITE_CONTRACT_ADDRESS is not configured");
  await ensureTargetChain();
  const provider = new BrowserProvider(window.ethereum);
  const signer = await provider.getSigner();
  return new Contract(CONTRACT_ADDRESS, AETHERGRID_ABI, signer);
}

export async function getReadContract() {
  if (!window.ethereum) throw new Error("MetaMask is not installed");
  if (!CONTRACT_ADDRESS) throw new Error("VITE_CONTRACT_ADDRESS is not configured");
  await ensureTargetChain();
  const provider = new BrowserProvider(window.ethereum);
  return new Contract(CONTRACT_ADDRESS, AETHERGRID_ABI, provider);
}

export function toWei(ethValue) {
  return parseEther(String(ethValue || "0"));
}

export function toEth(weiValue) {
  try {
    return formatEther(weiValue ?? 0n);
  } catch {
    return "0";
  }
}

export const ROLES = {
  NONE: 0,
  PRODUCER: 1,
  BUYER: 2,
  ADMIN: 3
};
