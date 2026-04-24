# AetherGrid Install And Run

This guide covers local testing, public deployment, and teammate demo usage.

## What AetherGrid Includes

- `contracts/`: Hardhat + Solidity ERC1155 REC contract
- `backend/`: Express oracle API + contract event listener + Supabase sync
- `frontend/`: React + Tailwind dApp for producers, sellers, and buyers
- `supabase/schema.sql`: indexing tables for RECs, listings, users, and submissions

## A. Local Setup

### 1. Requirements

- Node.js 20+
- npm 10+
- MetaMask
- Supabase project

### 2. Install dependencies

From the repo root:

```bash
npm install
```

### 3. Create environment files

```bash
cp contracts/.env.example contracts/.env
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env.local
```

### 4. Set up Supabase

1. Create a Supabase project.
2. Open the SQL editor.
3. Run [schema.sql](/D:/AetherGrid/supabase/schema.sql).
4. Copy:
   - Project URL
   - Secret/service key

### 5. One-command local dev

```bash
npm run dev:local
```

This command automatically:

- starts Hardhat local RPC if it is not already running
- deploys the REC contract
- updates backend and frontend env files with the latest contract address
- sets the backend oracle key to Hardhat Account #0
- starts backend and frontend

After that, you only need to:

1. add/import Hardhat accounts in MetaMask
2. open `http://localhost:5173`

### 6. Manual local blockchain flow

Terminal 1:

```bash
npm run chain:local
```

Leave it running.

### 7. Deploy the contract locally

Terminal 2:

```bash
npm run deploy:local
```

Copy the latest deployed contract address.

### 8. Configure backend

In [backend/.env](/D:/AetherGrid/backend/.env):

```env
PORT=4000
CORS_ORIGIN=http://localhost:5173
RPC_URL=http://127.0.0.1:8545
CONTRACT_ADDRESS=0x_your_latest_local_contract
ORACLE_PRIVATE_KEY=0x_hardhat_account_0_private_key
SUPABASE_URL=https://your-project-ref.supabase.co
SUPABASE_SERVICE_ROLE_KEY=your_supabase_secret_key
PINATA_GATEWAY_URL=https://gateway.pinata.cloud/ipfs
NETWORK_NAME=Hardhat Local
```

Use the first private key printed by `hardhat node` as `ORACLE_PRIVATE_KEY`.

### 9. Configure frontend

In [frontend/.env.local](/D:/AetherGrid/frontend/.env.local):

```env
VITE_API_URL=http://localhost:4000
VITE_CONTRACT_ADDRESS=0x_your_latest_local_contract
VITE_CHAIN_ID=31337
```

### 10. Add local network to MetaMask

- Network name: `Hardhat Local`
- RPC URL: `http://127.0.0.1:8545`
- Chain ID: `31337`
- Currency symbol: `ETH`

Import at least two Hardhat test accounts into MetaMask.

### 11. Run backend and frontend

Terminal 3:

```bash
npm --workspace backend run dev
```

Terminal 4:

```bash
npm --workspace frontend run dev
```

Open:

```text
http://localhost:5173
```

## B. Deployment Guide

### 0. Uploading to GitHub safely

Before pushing, verify that these files are not committed:

- `contracts/.env`
- `backend/.env`
- `frontend/.env.local`
- any private key text files
- any screenshots containing secrets

Safe to commit:

- source code
- docs
- `supabase/schema.sql`
- `.env.example` files

Basic GitHub flow:

```bash
git init
git add .
git commit -m "Prepare AetherGrid for deployment"
git branch -M main
git remote add origin https://github.com/your-org/aethergrid.git
git push -u origin main
```

Do not paste private keys into commits, issues, PRs, or README files.

### 1. Deploying frontend on Vercel

Recommended root: `frontend`

Build command:

```bash
npm run build
```

Output directory:

```text
dist
```

Framework preset:

```text
Vite
```

Environment variables:

```env
VITE_API_URL=https://your-backend-url
VITE_CONTRACT_ADDRESS=0x_deployed_contract
VITE_CHAIN_ID=80002
```

### 2. Deploying backend on Render or Replit

Recommended start command:

```bash
npm --workspace backend run start
```

Recommended build/install command:

```bash
npm install
```

Required environment variables:

```env
PORT=4000
CORS_ORIGIN=https://your-frontend-url
RPC_URL=https://rpc-amoy.polygon.technology
CONTRACT_ADDRESS=0x_deployed_contract
ORACLE_PRIVATE_KEY=0x_oracle_private_key
SUPABASE_URL=https://your-project-ref.supabase.co
SUPABASE_SERVICE_ROLE_KEY=your_supabase_secret_key
PINATA_GATEWAY_URL=https://gateway.pinata.cloud/ipfs
NETWORK_NAME=Polygon Amoy
```

#### Replit notes

- import the GitHub repo into Replit
- set the run command to:

```bash
npm --workspace backend run start
```

- add secrets in the Replit Secrets panel
- allow the backend to stay awake during the demo if possible

#### Render notes

- create a new Web Service from the GitHub repo
- set the root directory to the repo root
- set build command:

```bash
npm install
```

- set start command:

```bash
npm --workspace backend run start
```

### 3. Connecting frontend to backend

- `VITE_API_URL` must point to the deployed backend URL
- backend `CORS_ORIGIN` must match the deployed frontend URL exactly
- frontend `VITE_CONTRACT_ADDRESS` must match the deployed contract

## C. Blockchain Setup

### Local Hardhat

```bash
npm run chain:local
npm run deploy:local
```

Use `31337` in frontend and `http://127.0.0.1:8545` in backend.

### Polygon Amoy

1. Fund the oracle/deployer wallet with Amoy POL.
2. Set [contracts/.env](/D:/AetherGrid/contracts/.env):

```env
AMOY_RPC_URL=https://rpc-amoy.polygon.technology
DEPLOYER_PRIVATE_KEY=0x_your_deployer_private_key
POLYGONSCAN_API_KEY=optional
```

3. Deploy:

```bash
npm --workspace contracts run compile
npm --workspace contracts run deploy:amoy
```

4. Copy the deployed contract address into backend and frontend env files.

## D. Teammate Instructions

Teammates do not need to run code if the app is deployed.

They only need:

- MetaMask
- the correct network added
- the website URL

### MetaMask setup

For Polygon Amoy:

- Network name: `Polygon Amoy`
- RPC URL: `https://rpc-amoy.polygon.technology`
- Chain ID: `80002`
- Currency symbol: `POL`
- Block explorer: `https://amoy.polygonscan.com`

### Teammate flow

1. Open the website URL.
2. Click `Connect Wallet`.
3. Approve network switch in MetaMask.
4. Use the Producer panel to mint a REC.
5. Use the REC detail page to list it.
6. Switch wallets and buy from Marketplace.
7. Retire the REC from the buyer wallet.

## E. Demo Script

### Person 1: Producer

1. Open `Producer`.
2. Submit valid renewable energy data.
3. Mint a REC.

Expected result:

- new REC appears on Dashboard
- submission is indexed in Supabase

### Person 2: Seller

1. Open the REC detail page from the owner wallet.
2. Enter a price.
3. Click `List REC`.

Expected result:

- listing appears in Marketplace
- on-chain escrow succeeds

### Person 3: Buyer

1. Connect a different wallet.
2. Open Marketplace.
3. Click `Buy REC`.
4. Open REC detail.
5. Click `Retire REC`.

Expected result:

- ownership transfers to buyer
- REC status changes to retired
- listing closes

## Common Demo Issues

- `fetch failed`: backend RPC or Supabase URL is wrong, or local chain is not running
- MetaMask wrong network: verify chain ID matches `VITE_CHAIN_ID`
- duplicate mint rejected: same submission hash already minted
- missing listings: confirm backend listener is running and Supabase schema is applied
- local contract mismatch: after restarting Hardhat, redeploy and update env files again
- live frontend cannot call backend: backend `CORS_ORIGIN` must exactly match the Vercel domain
- teammates see no wallet balance: they need their own Amoy POL, not your oracle wallet
