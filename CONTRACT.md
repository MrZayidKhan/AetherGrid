# AetherGridREC contract

The [Solidity contract](contracts/contracts/AetherGridREC.sol) stores REC lots in its own registry. Each lot has an ID, owner, whole-MWh quantity, and descriptive metadata.

| Operation | Effect |
| --- | --- |
| `mintREC(uint256)` | Creates a lot for the caller with default metadata. |
| `mintREC(uint256,string,string,string)` | Creates a lot with plant, location, and source information. |
| `listREC(uint256,uint256)` | Lets the owner set a positive price per MWh in wei. |
| `buyREC(uint256)` | Purchases the entire available quantity. |
| `buyREC(uint256,uint256)` | Purchases a specified whole-MWh quantity. A partial purchase produces a child lot and leaves the remaining quantity listed. |
| `fetchUserRECs(address)`, `fetchListedRECs()` | Return lots for the dashboard and marketplace. |

Buyers cannot purchase their own lots. Payment must equal the unit price multiplied by the purchased quantity. The contract records activity through events and aggregate counters.

The [registry layer](ARCHITECTURE.md) records retirement separately. Minting is open and uses producer-entered data.

Run `npm --workspace contracts test` from the repository root.
