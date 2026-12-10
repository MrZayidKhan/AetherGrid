import { spawn } from "node:child_process";
import { setTimeout as delay } from "node:timers/promises";

const LOCAL_RPC_URL = "http://127.0.0.1:8545";
const npmCommand = process.platform === "win32" ? "npm.cmd" : "npm";
const CHILDREN = [];

function buildCommand(command, args) {
  if (process.platform === "win32" && command === npmCommand) {
    return {
      command: "cmd.exe",
      args: ["/c", command, ...args]
    };
  }

  return { command, args };
}

function log(message) {
  process.stdout.write(`[dev:local] ${message}\n`);
}

async function isRpcReady() {
  try {
    const response = await fetch(LOCAL_RPC_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: 1,
        method: "eth_chainId",
        params: []
      }),
      signal: AbortSignal.timeout(2000)
    });
    if (!response.ok) return false;
    const { result } = await response.json();
    return result === "0x7a69";
  } catch {
    return false;
  }
}

function spawnProcess(command, args, label, options = {}) {
  const resolved = buildCommand(command, args);
  const child = spawn(resolved.command, resolved.args, {
    cwd: process.cwd(),
    shell: false,
    stdio: ["inherit", "pipe", "pipe"],
    ...options
  });

  CHILDREN.push(child);

  child.stdout.on("data", (chunk) => process.stdout.write(`[${label}] ${chunk}`));
  child.stderr.on("data", (chunk) => process.stderr.write(`[${label}] ${chunk}`));

  child.on("error", (error) => {
    process.stderr.write(`[${label}] ${error.message}\n`);
    shutdown();
    process.exit(1);
  });
  child.on("exit", (code) => {
    if (!options.longRunning) return;
    if (code !== null && code !== 0) {
      process.stderr.write(`[${label}] exited with code ${code}\n`);
    }
  });

  return child;
}

async function waitForRpc(timeoutMs = 20000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    if (await isRpcReady()) return true;
    await delay(500);
  }
  throw new Error("Timed out waiting for local Hardhat RPC at http://127.0.0.1:8545");
}

async function ensureLocalChain() {
  if (await isRpcReady()) {
    log("Detected existing local Hardhat RPC on port 8545.");
    return null;
  }

  log("Starting local Hardhat node...");
  const chain = spawnProcess(npmCommand, ["run", "chain:local"], "chain", { longRunning: true });
  await waitForRpc();
  log("Local Hardhat node is ready.");
  return chain;
}

async function deployLocalContract() {
  log("Deploying fresh local contract...");
  return await new Promise((resolve, reject) => {
    const resolved = buildCommand(npmCommand, ["run", "deploy:local"]);
    const child = spawn(resolved.command, resolved.args, {
      cwd: process.cwd(),
      shell: false,
      stdio: ["inherit", "pipe", "pipe"]
    });

    let combinedOutput = "";
    child.stdout.on("data", (chunk) => {
      const text = chunk.toString();
      combinedOutput += text;
      process.stdout.write(`[deploy] ${text}`);
    });
    child.stderr.on("data", (chunk) => {
      const text = chunk.toString();
      combinedOutput += text;
      process.stderr.write(`[deploy] ${text}`);
    });

    child.once("error", reject);
    child.on("close", (code) => {
      if (code !== 0) {
        reject(new Error("Local deploy failed."));
        return;
      }
      const match = combinedOutput.match(/AetherGridREC deployed to:\s*(0x[a-fA-F0-9]{40})/);
      if (!match) {
        reject(new Error("Could not parse deployed contract address from local deploy output."));
        return;
      }
      resolve(match[1]);
    });
  });
}

async function syncEnvFiles(contractAddress) {
  log("Syncing local environment files...");
  await new Promise((resolve, reject) => {
    const resolved = buildCommand(process.execPath, ["scripts/sync-local-env.mjs", contractAddress]);
    const child = spawn(resolved.command, resolved.args, {
      cwd: process.cwd(),
      shell: false,
      stdio: "inherit"
    });
    child.once("error", reject);
    child.on("exit", (code) => (code === 0 ? resolve() : reject(new Error("Failed to sync local env files."))));
  });
}

function startAppProcesses() {
  log("Starting backend...");
  spawnProcess(npmCommand, ["--workspace", "backend", "run", "dev"], "backend", { longRunning: true });
  log("Starting frontend...");
  spawnProcess(npmCommand, ["--workspace", "frontend", "run", "dev"], "frontend", { longRunning: true });
}

function shutdown() {
  for (const child of CHILDREN) {
    if (!child.killed) {
      child.kill();
    }
  }
}

process.on("SIGINT", () => {
  shutdown();
  process.exit(0);
});

process.on("SIGTERM", () => {
  shutdown();
  process.exit(0);
});

try {
  await ensureLocalChain();
  const contractAddress = await deployLocalContract();
  await syncEnvFiles(contractAddress);
  startAppProcesses();
  log(`Contract deployed at ${contractAddress}.`);
  log("Open the URL printed by Vite and connect MetaMask to Hardhat Local (31337).");
  await new Promise(() => {});
} catch (error) {
  shutdown();
  console.error(error.message);
  process.exit(1);
}
