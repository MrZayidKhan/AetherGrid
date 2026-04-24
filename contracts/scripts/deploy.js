const hre = require("hardhat");
require("dotenv").config();

async function main() {
  const networkName = hre.network.name;
  const privateKey = (process.env.DEPLOYER_PRIVATE_KEY || "").trim();
  if (networkName !== "localhost" && networkName !== "hardhat" && !/^0x[0-9a-fA-F]{64}$/.test(privateKey)) {
    throw new Error("DEPLOYER_PRIVATE_KEY must be a 32-byte hex private key: 0x followed by exactly 64 hex characters.");
  }

  const [deployer] = await hre.ethers.getSigners();
  if (!deployer) {
    throw new Error("No deployer account configured. Check contracts/.env.");
  }

  console.log(`Deploying AetherGridREC with ${deployer.address}`);

  const AetherGridREC = await hre.ethers.getContractFactory("AetherGridREC");
  const contract = await AetherGridREC.deploy([deployer.address]);
  await contract.waitForDeployment();

  const address = await contract.getAddress();
  console.log(`AetherGridREC deployed to: ${address}`);
  console.log(`Admin role granted to: ${deployer.address}`);
  console.log("Set CONTRACT_ADDRESS in backend/.env and VITE_CONTRACT_ADDRESS in frontend/.env.local");
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
