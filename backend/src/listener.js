import { assertRuntimeConfig, config } from "./config.js";
import { attachContractListeners } from "./eventSync.js";

assertRuntimeConfig();
attachContractListeners(console);
console.log(`AetherGrid event listener attached to ${config.contractAddress}`);
console.log("Waiting for RECMinted, RECListed, RECSold, and RECRetired events...");
