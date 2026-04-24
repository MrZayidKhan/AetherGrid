const hre = require("hardhat");
require("dotenv").config();
const fs = require("node:fs");
const path = require("node:path");

function writeDeploymentRecord(networkName, deployer, address) {
  const root = path.resolve(__dirname, "..", "..");
  const deploymentDir = path.join(root, ".deployment");
  if (!fs.existsSync(deploymentDir)) {
    fs.mkdirSync(deploymentDir, { recursive: true });
  }

  const payload = {
    network: networkName,
    deployer,
    contractAddress: address,
    deployedAt: new Date().toISOString()
  };

  fs.writeFileSync(
    path.join(deploymentDir, `${networkName}.json`),
    `${JSON.stringify(payload, null, 2)}\n`,
    "utf8"
  );
}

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
  const contract = await AetherGridREC.deploy();
  await contract.waitForDeployment();

  const address = await contract.getAddress();
  writeDeploymentRecord(networkName, deployer.address, address);

  console.log(`AetherGridREC deployed to: ${address}`);
  console.log("");
  console.log("Use these values:");
  console.log(`CONTRACT_ADDRESS=${address}`);
  console.log(`VITE_CONTRACT_ADDRESS=${address}`);
  console.log(`Deployment record written to .deployment/${networkName}.json`);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
