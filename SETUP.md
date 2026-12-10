# Setup and deployment

Start with the [README](README.md#quick-start) for the local demo.

## Optional Supabase registry

1. Run [supabase/schema.sql](supabase/schema.sql) in your Supabase project's SQL editor.
2. Set `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` in `backend/.env` using the [backend template](backend/.env.example). Keep the service-role key on the server.
3. Start the app. If the local chain is already deployed, restart only the API to keep the same deployment.
4. Open http://localhost:4000/api/health and check that `supabaseConfigured` is true. MetaMask prompts for signatures when saving mint metadata or retiring an owned, unlisted lot.

Use a separate database for each deployment. Registry tables are keyed by REC ID, and new contracts reuse IDs. For a fresh local demo, use an empty registry or omit Supabase.

## Manual local startup

Run `npm ci` from the root. Use separate terminals for processes that stay running.

1. Start Hardhat with `npm run chain:local`.
2. Deploy with `npm run deploy:local`.
3. Set both apps' local configuration with `npm run env:local -- 0xYOUR_DEPLOYED_CONTRACT_ADDRESS`.
4. Run `npm run backend:dev` and `npm run frontend:dev`.

If Vite uses another port, match `CORS_ORIGIN` to the exact URL shown in the browser.

## Polygon Amoy

1. Copy [contracts/.env.example](contracts/.env.example) to `contracts/.env`. Set `DEPLOYER_PRIVATE_KEY` to a funded Amoy test account. Set `AMOY_RPC_URL` for a custom RPC.
2. Run `npm run deploy:amoy` and copy the printed contract address.
3. Configure the frontend with `VITE_CONTRACT_ADDRESS`, `VITE_CHAIN_ID=80002`, and `VITE_RPC_URL`. Set `VITE_API_URL` if hosting the API. Run `npm run build` at the root and serve `frontend/dist` with an SPA fallback. A [Vercel rewrite](frontend/vercel.json) is available.
4. For a hosted API, run `npm ci` and `npm --workspace backend start` from the root. Configure `RPC_URL`, `CONTRACT_ADDRESS`, `NETWORK_NAME=Polygon Amoy`, and `CORS_ORIGIN` with the exact frontend origin. Add the Supabase settings for registry writes.
5. Connect MetaMask to chain ID 80002 with a funded Amoy test wallet and follow the [trade walkthrough](README.md#try-a-trade).

Use the [frontend](frontend/.env.example), [backend](backend/.env.example), and [contract](contracts/.env.example) templates for variable names. Rebuild the frontend after changing its environment variables.
