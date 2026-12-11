# AetherGrid

![AetherGrid | Renewable energy credit marketplace](docs/assets/aethergrid-title.gif)

AetherGrid is a demo marketplace for renewable energy credits (RECs). Producers mint lots in whole megawatt-hours, list them at a price per MWh, and sell all or part of the available quantity to another wallet. The project models **1 REC per MWh**.

## Quick start

Install Node.js 22 LTS, npm, and MetaMask. From the repository root:

```sh
npm ci
npm run dev:local
```

Open the URL printed by Vite, usually http://localhost:5173. The launcher starts or reuses a local chain, deploys a fresh contract, updates local environment files, and starts the API and frontend. The first contract compile downloads Solidity 0.8.24.

| MetaMask setting | Value |
| --- | --- |
| Network | Hardhat Local |
| RPC URL | `http://127.0.0.1:8545` |
| Chain ID | 31337 |
| Currency | ETH |

Import two funded test accounts using the keys printed by Hardhat. Use those accounts only on the local chain. Each run of the launcher points the app to a fresh contract with a new inventory.

### Try a trade

1. Connect the first wallet and mint **10 MWh** in **Producer**.
2. List the lot in **Dashboard** with a price per MWh.
3. Switch to the second wallet and buy **4 MWh** in **Marketplace**.
4. Confirm that the buyer has a 4 MWh lot and the original listing has 6 MWh left.
5. With the optional Supabase registry configured, retire the purchased lot in the buyer's dashboard and sign the request in MetaMask.

## Architecture

```mermaid
flowchart TD
    App["React dApp"] -->|"Sign transactions"| Wallet["MetaMask"]
    App -->|"Read listings and inventory"| RPC["Blockchain RPC"]
    Wallet -->|"Submit transactions"| RPC
    RPC --> Contract["Solidity REC contract"]
    App -->|"Analytics and signed registry requests"| API["Express API"]
    API -->|"Read state and events"| RPC
    API -->|"Metadata and retirement"| DB[("Supabase")]
```

| Path | Stack and responsibility |
| --- | --- |
| `frontend/` | React, Vite, Tailwind CSS, ethers v6, and MetaMask for browsing and wallet transactions |
| `contracts/` | Solidity 0.8.24, Hardhat, and OpenZeppelin ReentrancyGuard for minting, listing, and settlement |
| `backend/` | Node.js, Express, and ethers v6 for analytics and signed registry requests |
| `supabase/` | PostgreSQL schema for supplementary metadata and retirement records |
| `scripts/` | Local startup, deployment checks, and configuration helpers |

Ownership and trades live on-chain. Retirement is an application-level record that the contract does not enforce. Producers enter their own generation data, and the app uses a fixed factor for its carbon estimates.

## Configuration and checks

See the [setup guide](SETUP.md) for the optional registry, manual startup, and Polygon Amoy deployment. The [architecture notes](ARCHITECTURE.md) and [contract guide](CONTRACT.md) explain the data flow and trading rules.

```sh
npm run compile
npm --workspace contracts test
npm run build
```

With the API running locally, [the health endpoint](http://localhost:4000/api/health) reports which services are configured. Before testing retirement, confirm that its response shows `supabaseConfigured: true`. If it does not, follow the [optional Supabase registry setup](SETUP.md#optional-supabase-registry). Use the trade walkthrough above to check the wallet, RPC, and contract together.

## Hackathon team

We built AetherGrid as a four-person hackathon project.

| Team member | Project area |
| --- | --- |
| **Mohammed Zayid Khan** | Solidity smart contracts and blockchain integration |
| **Mohammed Muneeb** | Express API, Supabase registry, and registry setup documentation |
| **Inchara CS** | React frontend and marketplace interface |
| **Lakshya S** | Role-based dashboard, smart contract role checks, REC analytics, retirement workflow integration, and end-to-end testing |
