# AetherGridREC Contract

File: `contracts/contracts/AetherGridREC.sol`

## Standard

The contract is an OpenZeppelin ERC1155 with burn and supply extensions.

Each `tokenId` represents one full REC batch. The amount represents the batch size derived from verified MWh. Sales are not partial: listing moves the entire holder balance into contract escrow.

## Public Functions

### `mintREC(address to, uint256 amount, string metadataURI, bytes32 submissionHash)`

Mints a new REC batch.

- Only the oracle role can call.
- `to` cannot be zero address.
- `amount` must be positive.
- `metadataURI` must be non-empty.
- `submissionHash` must be unique and non-zero.
- Emits `RECMinted(tokenId, owner, amount, submissionHash, metadataURI)`.

### `listREC(uint256 tokenId, uint256 price)`

Lists a full REC batch.

- Token must exist.
- REC must not be retired.
- Price must be positive.
- Existing listing must be inactive.
- Caller must own a positive balance.
- Contract escrows the full balance.
- Emits `RECListed(tokenId, price)`.

### `buyREC(uint256 tokenId) payable`

Buys a listed REC.

- Listing must be active.
- Buyer cannot be seller.
- REC must not be retired.
- `msg.value` must exactly equal listing price.
- Seller receives payment.
- Buyer receives full escrowed ERC1155 batch.
- Emits `RECSold(tokenId, buyer)`.

### `retireREC(uint256 tokenId)`

Retires a REC forever.

- Token must exist.
- REC must not already be retired.
- REC must not be actively listed.
- Caller must own a positive balance.
- Caller balance is burned.
- REC is marked retired.
- Emits `RECRetired(tokenId)`.

## Storage

```solidity
struct Listing {
    address seller;
    uint256 price;
    uint256 amount;
    bool active;
}

mapping(uint256 => Listing) public listings;
```

Additional metadata:

```solidity
struct RECMetadata {
    string metadataURI;
    bool retired;
    uint256 mintedAt;
}
```

Replay protection:

```solidity
mapping(bytes32 => bool) public processedSubmissionHashes;
```

## Events

```solidity
event RECMinted(uint256 indexed tokenId, address indexed owner, uint256 amount, bytes32 indexed submissionHash, string metadataURI);
event RECListed(uint256 indexed tokenId, address indexed seller, uint256 price, uint256 amount);
event RECSold(uint256 indexed tokenId, address indexed seller, address indexed buyer, uint256 price, uint256 amount);
event RECRetired(uint256 indexed tokenId, address indexed owner, uint256 amount);
```

## Deployment

```bash
npm --workspace contracts run compile
npm --workspace contracts run deploy:amoy
```

Expected deployment log:

```text
AetherGridREC deployed to: 0x...
```

Use the deployed address in:

- `backend/.env` as `CONTRACT_ADDRESS`
- `frontend/.env.local` as `VITE_CONTRACT_ADDRESS`
