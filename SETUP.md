# AetherGrid Setup Guide

This guide is the shortest path to install dependencies, configure the environment, and run AetherGrid.

## 1. Install Dependencies

From the repo root:

```bash
npm install
```

If PowerShell blocks npm scripts:

```bash
npm.cmd install
```

Expected result:

```text
workspace dependencies are installed for contracts, backend, and frontend
```

## 2. Create Environment Files

From the repo root:

```bash
cp contracts/.env.example contracts/.env
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env.local
```

If `cp` does not work in your shell, copy the files manually.

## 3. Choose How You Want to Run It

You have two good options:

1. Local Hardhat blockchain
2. Polygon Amoy testnet

If you just want the team to test fast without faucets, use the local option.

## 4. Local Hardhat Run

### 4.0 Fast path

Run everything with one command:

```bash
npm run dev:local
```

This will automatically:

- start the local Hardhat node if needed
- deploy a fresh REC contract
- update backend and frontend env files with the latest local contract address
- set the backend oracle key to Hardhat Account #0
- start backend and frontend

Then you only need to:

1. add `Hardhat Local` to MetaMask
2. import at least two Hardhat test accounts
3. open `http://localhost:5173`

### 4.0 Manual path

### 4.1 Start the blockchain

```bash
npm run chain:local
```

Expected output:

```text
Started HTTP and WebSocket JSON-RPC server at http://127.0.0.1:8545/
```

Leave this terminal running.

### 4.2 Deploy the contract locally

Open a second terminal:

```bash
npm run deploy:local
```

Expected output:

```text
Deploying AetherGridREC with 0x...
AetherGridREC deployed to: 0x...
```

Copy the deployed contract address.

### 4.3 Configure backend for local chain

Edit `backend/.env`:

```env
PORT=4000
CORS_ORIGIN=http://localhost:5173
RPC_URL=http://127.0.0.1:8545
CONTRACT_ADDRESS=0x_local_contract_address
ORACLE_PRIVATE_KEY=0x_hardhat_account_private_key
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_SERVICE_ROLE_KEY=your_service_role_key
PINATA_GATEWAY_URL=https://gateway.pinata.cloud/ipfs
```

Use the first Hardhat test account private key shown by `hardhat node` as `ORACLE_PRIVATE_KEY`.

If you used `npm run dev:local`, this is already handled for you.

### 4.4 Configure frontend for local chain

Edit `frontend/.env.local`:

```env
VITE_API_URL=http://localhost:4000
VITE_CONTRACT_ADDRESS=0x_local_contract_address
VITE_CHAIN_ID=31337
```

### 4.5 Set up MetaMask for local chain

Add a custom network:

- Network name: `Hardhat Local`
- RPC URL: `http://127.0.0.1:8545`
- Chain ID: `31337`
- Currency symbol: `ETH`

Import one of the private keys printed by `hardhat node`.

### 4.6 Run backend and frontend

In terminal 3:

```bash
npm --workspace backend run dev
```

In terminal 4:

```bash
npm --workspace frontend run dev
```

Expected result:

- backend running on `http://localhost:4000`
- frontend running on `http://localhost:5173`
- MetaMask can connect to Hardhat Local

Open:

```text
http://localhost:5173
```

## 5. Polygon Amoy Run

Use this when you want a shared hosted testnet flow instead of local-only testing.

### 5.1 Set contract env

Edit `contracts/.env`:

```env
AMOY_RPC_URL=https://rpc-amoy.polygon.technology
DEPLOYER_PRIVATE_KEY=0x_your_deployer_private_key
POLYGONSCAN_API_KEY=optional_polygonscan_api_key
```

### 5.2 Compile and deploy

```bash
npm --workspace contracts run compile
npm --workspace contracts run deploy:amoy
```

Expected deploy output:

```text
Deploying AetherGridREC with 0x...
AetherGridREC deployed to: 0x...
```

Copy the contract address.

### 5.3 Configure backend

Edit `backend/.env`:

```env
PORT=4000
CORS_ORIGIN=http://localhost:5173
RPC_URL=https://rpc-amoy.polygon.technology
CONTRACT_ADDRESS=0x_deployed_contract_address
ORACLE_PRIVATE_KEY=0x_same_wallet_that_deployed_or_owns_contract
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_SERVICE_ROLE_KEY=your_service_role_key
PINATA_GATEWAY_URL=https://gateway.pinata.cloud/ipfs
```

### 5.4 Configure frontend

Edit `frontend/.env.local`:

```env
VITE_API_URL=http://localhost:4000
VITE_CONTRACT_ADDRESS=0x_deployed_contract_address
VITE_CHAIN_ID=80002
```

### 5.5 Run backend and frontend

```bash
npm --workspace backend run dev
npm --workspace frontend run dev
```

Open:

```text
http://localhost:5173
```

## 6. Supabase Setup

Create a Supabase project and run `supabase/schema.sql` in the SQL editor.

Expected tables:

- `users`
- `recs`
- `listings`

Use the project URL and service role key in `backend/.env`.

## 7. Basic Test Flow

1. Connect MetaMask.
2. Open Producer Panel.
3. Submit energy data.
4. Confirm mint success.
5. Open the REC detail page.
6. List the REC.
7. Switch accounts and buy it.
8. Retire the REC from the buyer account.

## 8. Common Problems

- `invalid private key`: key must be `0x` plus exactly 64 hex characters
- `insufficient funds`: add Amoy POL or use local Hardhat chain
- MetaMask wrong network: check `VITE_CHAIN_ID`
- backend not syncing: verify `CONTRACT_ADDRESS`, `RPC_URL`, and Supabase service role key
- local chain reset: if `hardhat node` restarts, redeploy and update addresses

## 9. Recommended Files to Read Next

- [INSTALL.md](./INSTALL.md)
- [ARCHITECTURE.md](./ARCHITECTURE.md)
- [CONTRACT.md](./CONTRACT.md)
