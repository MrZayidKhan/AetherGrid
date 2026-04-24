# AetherGrid

AetherGrid is a contract-first Renewable Energy Credit marketplace MVP.

The current working architecture is:

- Smart contract is the source of truth
- Frontend reads REC inventory and marketplace state directly from the contract
- Backend is optional analytics support and should not block mint/list/buy flows
- Local Hardhat plus ngrok is supported for demo access
- Polygon Amoy can still be used for a more stable public deployment

## Folder Structure

```text
AetherGrid/
  contracts/        Hardhat + Solidity marketplace contract
  backend/          Optional analytics API
  frontend/         Vite React + Tailwind dApp
  supabase/         Legacy indexing assets
  README.md
  SETUP.md
  INSTALL.md
  ARCHITECTURE.md
  CONTRACT.md
```

## Documentation

- [SETUP.md](./SETUP.md): fastest path to install, configure, and run the whole system
- [INSTALL_AND_RUN.md](./INSTALL_AND_RUN.md): full local run, deployment, teammate-demo, and demo-script guide
- [INSTALL.md](./INSTALL.md): detailed setup, deployment, troubleshooting, and testing flow
- [ARCHITECTURE.md](./ARCHITECTURE.md): system design and data flow
- [CONTRACT.md](./CONTRACT.md): smart contract behavior and deployment notes

## Prerequisites

- Node.js 20+
- npm 10+
- MetaMask
- Supabase project

## Quick Start

Use [SETUP.md](./SETUP.md) if you want the shortest setup path.

Basic bootstrap:

```bash
npm install
cp contracts/.env.example contracts/.env
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env.local
```

Then:

1. Choose a blockchain target:
   - local Hardhat for team testing
   - Polygon Amoy for shared testnet usage
2. Configure env files.
3. Deploy the contract.
4. Run backend and frontend.

Detailed instructions:

- quick setup and running: [SETUP.md](./SETUP.md)
- full local run, deployment, and teammate demo guide: [INSTALL_AND_RUN.md](./INSTALL_AND_RUN.md)
- full install and troubleshooting: [INSTALL.md](./INSTALL.md)

## Local Chain Option

You can run the full system against a local Hardhat chain for team testing with one command:

```bash
npm run dev:local
```

That command will:

- start Hardhat on `localhost:8545` if needed
- deploy a fresh local contract
- update `backend/.env`
- update `frontend/.env.local`
- start backend and frontend

Manual commands are still available if you want them:

```bash
npm run chain:local
npm run deploy:local
```

Then point:

- backend `RPC_URL` to `http://127.0.0.1:8545`
- backend `CONTRACT_ADDRESS` to the local deployed contract
- frontend `VITE_CHAIN_ID=31337`
- frontend `VITE_CONTRACT_ADDRESS` to the local deployed contract

Local run flow:

```bash
npm run chain:local
npm run deploy:local
npm --workspace backend run dev
npm --workspace frontend run dev
```

Open `http://localhost:5173`.

## Hardhat + ngrok Demo Flow

If you are demoing from a local Hardhat chain exposed over ngrok:

1. Start Hardhat and keep it running
2. Deploy the contract to that exact node
3. Run:

```bash
npm run env:ngrok:vercel
```

4. Copy the printed values into Vercel:
   - `VITE_CONTRACT_ADDRESS`
   - `VITE_CHAIN_ID=31337`
   - `VITE_RPC_URL=<your ngrok RPC URL>`
5. Redeploy Vercel
6. Run:

```bash
npm run verify:contract
```

That check confirms the configured RPC URL and contract address are pointing at a contract that really implements `fetchUserRECs(address)`.

## Polygon Amoy Run Flow

For a less fragile public deployment, deploy the contract to Amoy and then point Vercel/Render at the Amoy RPC and contract address instead of a local ngrok tunnel.
