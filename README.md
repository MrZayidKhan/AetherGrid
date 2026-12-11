![AetherGrid animated title card for the renewable energy credit marketplace](docs/assets/aethergrid-title.gif)

# AetherGrid

AetherGrid is a hackathon prototype for trading renewable energy credits (RECs). Producers mint lots in whole megawatt-hours, list them at a price per MWh, and sell part or all of a lot to another wallet. The demo models **1 REC per MWh**.

[Run locally](#quick-start) · [Try a trade](#try-a-trade) · [Architecture](#architecture) · [Tech stack](#tech-stack) · [Project team](#project-team)

| Marketplace step | What you can try |
| --- | --- |
| Issue | Mint a lot with generation data and an energy quantity in MWh. |
| Trade | List a lot, buy a portion from a second wallet, and inspect both balances. |
| Retire | Record retirement of an eligible lot in the optional Supabase registry. |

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

The React app reads marketplace state from the blockchain and sends transactions through MetaMask. Express reads contract state and events for analytics and handles signed requests for the optional Supabase registry.

```mermaid
flowchart TD
    App[React app] -->|Signs transactions with| Wallet[MetaMask]
    App -->|Reads state from| Rpc[Blockchain RPC]
    Wallet -->|Submits transactions to| Rpc
    Rpc --> Contract[Solidity REC contract]
    App -->|Requests analytics and registry actions| Api[Express API]
    Api -->|Reads contract state and events| Rpc
    Api -->|Stores metadata and retirements| Db[(Supabase)]
```

Ownership and trades live on-chain. Retirement is recorded by the application. Generation data comes from the producer, and carbon estimates use a fixed factor.

## Tech stack

| Layer | Stack | Where to look |
| --- | --- | --- |
| Web app | React, Vite, Tailwind CSS, ethers v6, MetaMask | [Frontend](frontend/) |
| Contract | Solidity 0.8.24, Hardhat, OpenZeppelin | [Contracts and tests](contracts/) |
| API | Node.js, Express, ethers v6 | [Backend](backend/) |
| Registry | Supabase, PostgreSQL | [Database schema](supabase/) |
| Development | npm workspaces and local deployment scripts | [Scripts](scripts/) |

## Configuration and checks

See the [setup guide](SETUP.md) for the optional registry, manual startup, and Polygon Amoy deployment. The [architecture notes](ARCHITECTURE.md) and [contract guide](CONTRACT.md) explain the data flow and trading rules.

```sh
npm run compile
npm --workspace contracts test
npm run build
```

With the API running locally, [the health endpoint](http://localhost:4000/api/health) reports which services are configured. Before testing retirement, confirm that its response shows `supabaseConfigured: true`. If it does not, follow the [optional Supabase registry setup](SETUP.md#optional-supabase-registry). Use the trade walkthrough above to check the wallet, RPC, and contract together.

## Project team

We built AetherGrid as a four-person hackathon project.

| Team member | Project area |
| --- | --- |
| **Mohammed Zayid Khan** | Solidity smart contracts and blockchain integration |
| **Mohammed Muneeb** | Express API, Supabase registry, and registry setup documentation |
| **Inchara CS** | React frontend and marketplace interface |
| **Lakshya S** | Role-based dashboard, smart contract role checks, REC analytics, retirement workflow integration, and end-to-end testing |
