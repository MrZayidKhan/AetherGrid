import { config, hasContractConfig } from "./config.js";

if (!hasContractConfig()) {
  console.log("No CONTRACT_ADDRESS configured. Optional analytics listener is disabled.");
  process.exit(0);
}

console.log(`Optional analytics backend is configured for ${config.contractAddress} on ${config.networkName}.`);
console.log("Frontend core flows no longer depend on this listener.");
