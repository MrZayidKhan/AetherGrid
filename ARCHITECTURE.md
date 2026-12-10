# Architecture

See the [system diagram](README.md#architecture).

- **Trading.** The frontend reads the contract over JSON-RPC. MetaMask signs mint, list, and buy transactions.
- **Registry.** The API reads contract state and events on demand. Supabase stores supplementary metadata and retirement records. Inventory and marketplace transactions can fall back to direct chain access when the overlay is unavailable.
- **Registry writes.** The wallet signs an operation, contract address, token ID, timestamp, and payload. The API verifies the signature and checks on-chain ownership or minter eligibility before writing.
- **Retirement.** The application records retirement of an owned, unlisted lot. The contract does not burn credits or enforce their retirement. Displayed carbon estimates use a fixed factor.
- **Deployment.** Use a separate Supabase registry per contract deployment because REC IDs restart at 1.

See the [contract guide](CONTRACT.md) and [setup guide](SETUP.md).
