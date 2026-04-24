import { ethers } from "ethers";
import { config } from "./config.js";
import { AETHERGRID_ABI } from "./abi.js";

export function getProvider() {
  return new ethers.JsonRpcProvider(config.rpcUrl);
}

export function getOracleContract() {
  const provider = getProvider();
  const wallet = new ethers.Wallet(config.oraclePrivateKey, provider);
  return new ethers.Contract(config.contractAddress, AETHERGRID_ABI, wallet);
}

export function getReadContract() {
  return new ethers.Contract(config.contractAddress, AETHERGRID_ABI, getProvider());
}
