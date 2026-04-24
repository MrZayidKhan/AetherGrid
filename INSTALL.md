# AetherGrid Installation

These steps assume Node.js 20+, npm, MetaMask, and a Supabase account.

If you want the shortest install-and-run path, start with [SETUP.md](./SETUP.md). This file is the detailed version with deployment notes, troubleshooting, and end-to-end testing.

## 1. MetaMask

1. Install MetaMask from `https://metamask.io`.
2. Create or import a wallet.
3. Add Polygon Amoy:
   - Network name: `Polygon Amoy`
   - RPC URL: `https://rpc-amoy.polygon.technology`
   - Chain ID: `80002`
   - Currency symbol: `POL`
   - Explorer: `https://amoy.polygonscan.com`
4. Get testnet POL from a Polygon Amoy faucet.

Expected result: MetaMask shows `Polygon Amoy` and a positive testnet POL balance.

If it fails: confirm chain ID is `80002`, switch networks manually, and try another faucet if rate limited.

## 2. Install Dependencies

```bash
npm install
```

Expected output: npm installs workspace dependencies for `contracts`, `backend`, and `frontend`.

If PowerShell blocks npm scripts, use:

```bash
npm.cmd install
```

## 3. Supabase

1. Create a Supabase project.
2. Open SQL Editor.
3. Run the contents of `supabase/schema.sql`.
4. Copy:
   - Project URL
   - Service role key

Expected result: `users`, `recs`, and `listings` tables exist with public read policies.

If Supabase does not update: verify the backend uses the service role key, not the anon key.

## 4. Smart Contract Deployment

```bash
cp contracts/.env.example contracts/.env
```

Edit `contracts/.env`:

```env
AMOY_RPC_URL=https://rpc-amoy.polygon.technology
DEPLOYER_PRIVATE_KEY=0x_your_deployer_private_key
POLYGONSCAN_API_KEY=optional_polygonscan_api_key
```

Compile:

```bash
npm --workspace contracts run compile
```

Expected output:

```text
Compiled 1 Solidity file successfully
```

Deploy:

```bash
npm --workspace contracts run deploy:amoy
```

Expected output:

```text
Deploying AetherGridREC with 0x...
AetherGridREC deployed to: 0x...
```

Copy the contract address.

Troubleshooting:

- `insufficient funds`: fund the deployer wallet with Amoy POL.
- `invalid private key`: private key must start with `0x`.
- RPC timeout: retry or use an Alchemy/Infura Polygon Amoy RPC.

## 5. Backend

```bash
cp backend/.env.example backend/.env
```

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

Variable meanings:

- `PORT`: Express API port.
- `CORS_ORIGIN`: frontend origin allowed to call the backend.
- `RPC_URL`: Polygon Amoy RPC endpoint.
- `CONTRACT_ADDRESS`: deployed `AetherGridREC` address.
- `ORACLE_PRIVATE_KEY`: wallet that owns the contract and can call `mintREC`.
- `SUPABASE_URL`: Supabase project URL.
- `SUPABASE_SERVICE_ROLE_KEY`: backend-only key for table writes.
- `PINATA_GATEWAY_URL`: reserved for IPFS gateway usage.

Run:

```bash
npm --workspace backend run dev
```

Expected logs:

```text
AetherGrid API listening on http://localhost:4000
Mirroring contract 0x... on Polygon Amoy
```

If the server exits: check missing env vars and confirm the oracle wallet is the contract owner.

## 6. Event Listener

The API server attaches listeners automatically. For a separate worker:

```bash
npm --workspace backend run listener
```

Expected logs:

```text
AetherGrid event listener attached to 0x...
Waiting for RECMinted, RECListed, RECSold, and RECRetired events...
```

Debugging:

- If no events appear, confirm `CONTRACT_ADDRESS` and `RPC_URL`.
- If rows do not change, confirm Supabase service role key and table names.
- If Replit sleeps, run the listener in the same always-on process as the API or use a paid deployment.

## 7. Frontend

```bash
cp frontend/.env.example frontend/.env.local
```

Edit `frontend/.env.local`:

```env
VITE_API_URL=http://localhost:4000
VITE_CONTRACT_ADDRESS=0x_deployed_contract_address
VITE_CHAIN_ID=80002
```

Run:

```bash
npm --workspace frontend run dev
```

Expected output:

```text
Local: http://localhost:5173/
```

Open the URL, connect MetaMask, and use the app.

If CORS fails: set backend `CORS_ORIGIN` to the exact frontend URL.

## 8. Deployment Targets

Frontend to Vercel:

```bash
npm --workspace frontend run build
```

Set Vercel env vars:

```env
VITE_API_URL=https://your-replit-url
VITE_CONTRACT_ADDRESS=0x_deployed_contract_address
VITE_CHAIN_ID=80002
```

Backend to Replit:

```bash
npm install
npm --workspace backend run start
```

Set Replit secrets matching `backend/.env.example`.

Blockchain to Polygon Amoy:

```bash
npm --workspace contracts run deploy:amoy
```

## 9. Local Blockchain Testing

You can run AetherGrid fully locally with Hardhat instead of Polygon Amoy.

1. Start local chain:

```bash
npm run chain:local
```

Expected output:

```text
Started HTTP and WebSocket JSON-RPC server at http://127.0.0.1:8545/
```

2. In a second terminal, deploy locally:

```bash
npm run deploy:local
```

Expected output:

```text
Deploying AetherGridREC with 0x...
AetherGridREC deployed to: 0x...
```

3. Update `backend/.env`:

```env
RPC_URL=http://127.0.0.1:8545
CONTRACT_ADDRESS=0x_local_contract_address
ORACLE_PRIVATE_KEY=0x_private_key_from_hardhat_account_0
```

4. Update `frontend/.env.local`:

```env
VITE_API_URL=http://localhost:4000
VITE_CONTRACT_ADDRESS=0x_local_contract_address
VITE_CHAIN_ID=31337
```

5. Add the local Hardhat chain to MetaMask:
   - Network name: `Hardhat Local`
   - RPC URL: `http://127.0.0.1:8545`
   - Chain ID: `31337`
   - Currency symbol: `ETH`

6. Import one of the Hardhat test accounts into MetaMask using the private keys printed by `hardhat node`.

7. Start backend and frontend:

```bash
npm --workspace backend run dev
npm --workspace frontend run dev
```

Expected result: you can mint, list, buy, and retire entirely on local chain state without faucets.

Troubleshooting:

- MetaMask keeps switching away: make sure `VITE_CHAIN_ID=31337`.
- Transactions fail with unknown account: import a Hardhat test key into MetaMask.
- Backend mint fails: `ORACLE_PRIVATE_KEY` must match the owner account that deployed the local contract.
- State resets: restarting `hardhat node` resets chain state and contract addresses.

## Testing Flow

1. Connect wallet
   - Action: click `Connect`.
   - Expected result: MetaMask opens, switches to Polygon Amoy, wallet address appears.
   - Debug: install MetaMask, unlock wallet, confirm chain ID `80002`.

2. Submit energy data
   - Action: open Producer Panel and submit valid energy, source, location, timestamp.
   - Expected result: backend says telemetry is verified.
   - Debug: timestamp must be within 24 hours and source must be one of `solar`, `wind`, `hydro`, `geothermal`, `biomass`.

3. Mint REC
   - Action: click `Verify and Mint`.
   - Expected result: backend returns token ID and transaction hash; Supabase `recs` gets a row.
   - Debug: oracle wallet must own the contract and have Amoy POL.

4. View REC
   - Action: open Dashboard or REC detail.
   - Expected result: REC appears with `active` status.
   - Debug: refresh page; check backend `/recs`; check Supabase table.

5. List REC
   - Action: open REC detail from owner wallet, set ETH price, click `List REC`.
   - Expected result: MetaMask transaction succeeds; listing appears in Marketplace.
   - Debug: only the token owner can list; retired RECs cannot be listed.

6. Buy REC with another account
   - Action: switch MetaMask to a different funded account and click `Buy`.
   - Expected result: buyer receives the full ERC1155 batch; listing closes.
   - Debug: buyer cannot be seller; payment must exactly equal listing price.

7. Retire REC
   - Action: buyer opens REC detail and clicks `Retire REC`.
   - Expected result: contract burns the buyer balance and marks REC retired.
   - Debug: listed RECs must be bought or unlisted through a future cancel feature before retirement; this MVP has no cancel listing function.

## General Troubleshooting

- MetaMask issues: unlock MetaMask, select Polygon Amoy, refresh the app.
- Transaction failures: check Amoy POL balance, gas settings, wallet ownership, and contract address.
- Wrong network: app attempts to add/switch to Amoy; if blocked, add it manually.
- CORS errors: backend `CORS_ORIGIN` must match browser origin.
- Supabase not updating: verify service role key, SQL schema, listener logs, and Replit uptime.
- Contract deployment issues: retry RPC, verify private key, and ensure deployer has testnet POL.
