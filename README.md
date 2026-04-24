# AetherGrid

AetherGrid is a hackathon-ready decentralized Renewable Energy Credit (REC) MVP.

The platform uses a hybrid architecture:

- Polygon Amoy smart contract is the source of truth.
- Solidity ERC1155 contract mints, lists, sells, and retires full REC batches.
- Node.js + Express backend simulates IoT verification, calls oracle minting, and mirrors contract events.
- Supabase stores an indexed read model only.
- React + Tailwind frontend provides a futuristic MetaMask-driven user interface.

## Folder Structure

```text
AetherGrid/
  contracts/        Hardhat + Solidity ERC1155 REC contract
  backend/          Express API, oracle simulation, event listener
  frontend/         Vite React + Tailwind dApp
  supabase/         SQL schema for indexing tables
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

## Polygon Amoy Run Flow

For live shared testing on Amoy:

```bash
npm --workspace contracts run compile
npm --workspace contracts run deploy:amoy
npm --workspace backend run dev
npm --workspace frontend run dev
```

Before running those commands:

- fund the deployer/oracle wallet with Amoy POL
- create Supabase tables from `supabase/schema.sql`
- set `contracts/.env`, `backend/.env`, and `frontend/.env.local`

## Core Lifecycle

1. Producer submits renewable energy telemetry in the Producer Panel.
2. Backend validates source, timestamp, energy range, and simulated IoT quality.
3. Backend oracle wallet calls `mintREC`.
4. REC owner lists the full token batch on-chain.
5. Buyer purchases with Polygon Amoy testnet native token.
6. Contract transfers ownership from escrow to buyer.
7. Buyer retires the REC, burning the batch and marking it unusable.

## Production Notes

This MVP keeps metadata as data URIs for easy hackathon deployment. For production, pin metadata to IPFS or an immutable storage provider, harden oracle verification, and add historical backfill for event indexing.
