# AetherGrid Architecture

Operational setup and run instructions live in [SETUP.md](./SETUP.md), [INSTALL_AND_RUN.md](./INSTALL_AND_RUN.md), and [INSTALL.md](./INSTALL.md).

## Overview

AetherGrid uses a hybrid architecture where the blockchain is the settlement layer and Supabase is a read-optimized mirror.

```mermaid
flowchart LR
  Producer["Producer UI"] --> Backend["Express Oracle API"]
  Backend --> Verifier["IoT + Rule Verification"]
  Verifier --> Contract["AetherGridREC ERC1155"]
  Buyer["Buyer UI + MetaMask"] --> Contract
  Contract --> Listener["Event Listener"]
  Listener --> Supabase["Supabase Index"]
  Supabase --> Frontend["React Dashboard"]
```

## Components

### Smart Contract

`contracts/contracts/AetherGridREC.sol` is an ERC1155 contract. It handles:

- `mintREC`
- `listREC`
- `buyREC`
- `retireREC`

Listings escrow the full token batch in the contract. This prevents double selling and guarantees the token exists when a buyer pays.

The contract also enforces:

- oracle-only minting through `ORACLE_ROLE`
- replay protection through a `processedSubmissionHashes` mapping
- immutable retirement state for burned credits

### Backend

`backend/src/server.js` exposes:

- `POST /verify-energy`
- `POST /mint-rec`
- `GET /recs`
- `GET /listings`

`backend/src/verifier.js` simulates IoT readings and validates:

- energy amount range
- timestamp freshness
- source type
- location shape
- simulated sensor confidence
- simulated inverter efficiency
- submission hash generation for duplicate protection

`backend/src/eventSync.js` listens to contract events and mirrors updates into Supabase.

### Supabase

Supabase tables:

- `users`
- `recs`
- `listings`
- `submissions`

Supabase is not trusted for ownership or lifecycle rules. If Supabase and chain disagree, chain wins.

### Frontend

`frontend/src/App.jsx` implements:

- Landing Page
- Dashboard
- Producer Panel
- Marketplace
- REC Detail Page
- Transaction History

The frontend uses MetaMask and ethers.js for listing, buying, and retiring.

It reads backend health/config metadata to show the active contract and target network.

## Data Flow

### Minting

1. Producer submits energy data.
2. Backend validates payload and simulated IoT metrics.
3. Backend computes a deterministic submission hash and checks replay state.
4. Backend oracle calls `mintREC(owner, amount, metadataURI, submissionHash)`.
5. Contract emits `RECMinted`.
6. Backend writes the minted REC and submission status to Supabase.

### Listing

1. Owner clicks `List REC`.
2. MetaMask sends `listREC(tokenId, price)`.
3. Contract escrows the owner balance and emits `RECListed`.
4. Listener upserts Supabase `listings`.

### Buying

1. Buyer clicks `Buy`.
2. MetaMask sends `buyREC(tokenId)` with exact ETH/POL value.
3. Contract pays seller and transfers escrowed ERC1155 batch to buyer.
4. Listener updates REC owner and deactivates listing.

### Retirement

1. Owner clicks `Retire REC`.
2. MetaMask sends `retireREC(tokenId)`.
3. Contract burns the owner balance and marks the REC retired.
4. Listener marks Supabase REC as `retired`.

## Security Boundaries

- Oracle role is the mint authority.
- Users sign marketplace and retirement transactions directly.
- Backend service role key must never be exposed to the frontend.
- Frontend env vars are public and must only contain public configuration.

## Trust Model

- Blockchain is authoritative for minting, listing, settlement, and retirement.
- Backend is trusted only to validate and initiate minting through the oracle role.
- Supabase is a convenience index and must never override on-chain truth.
- Teammate/demo users only need a browser and MetaMask when the frontend/backend are deployed.

## Known MVP Limitations

- No listing cancellation function.
- No historical event backfill on server startup.
- Metadata is stored as data URI for simplicity.
- Oracle verification is simulated and rule-based.
- No production auth layer beyond wallet ownership enforced by contract.
