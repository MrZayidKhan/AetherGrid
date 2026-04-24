// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "@openzeppelin/contracts/token/ERC1155/ERC1155.sol";
import "@openzeppelin/contracts/token/ERC1155/extensions/ERC1155Burnable.sol";
import "@openzeppelin/contracts/token/ERC1155/extensions/ERC1155Supply.sol";
import "@openzeppelin/contracts/token/ERC1155/utils/ERC1155Holder.sol";
import "@openzeppelin/contracts/access/AccessControl.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

contract AetherGridREC is ERC1155, ERC1155Burnable, ERC1155Supply, ERC1155Holder, AccessControl, ReentrancyGuard {
    bytes32 public constant ORACLE_ROLE = keccak256("ORACLE_ROLE");

    struct Listing {
        address seller;
        uint256 price;
        uint256 amount;
        bool active;
    }

    struct RECMetadata {
        string metadataURI;
        bool retired;
        uint256 mintedAt;
    }

    uint256 private _nextTokenId = 1;

    mapping(uint256 => Listing) public listings;
    mapping(uint256 => RECMetadata) public recMetadata;
    mapping(bytes32 => bool) public processedSubmissionHashes;

    event RECMinted(
        uint256 indexed tokenId,
        address indexed owner,
        uint256 amount,
        bytes32 indexed submissionHash,
        string metadataURI
    );
    event RECListed(uint256 indexed tokenId, address indexed seller, uint256 price, uint256 amount);
    event RECSold(uint256 indexed tokenId, address indexed seller, address indexed buyer, uint256 price, uint256 amount);
    event RECRetired(uint256 indexed tokenId, address indexed owner, uint256 amount);

    constructor(address initialOracle) ERC1155("") {
        require(initialOracle != address(0), "Invalid oracle");
        _grantRole(DEFAULT_ADMIN_ROLE, initialOracle);
        _grantRole(ORACLE_ROLE, initialOracle);
    }

    function mintREC(
        address to,
        uint256 amount,
        string memory metadataURI,
        bytes32 submissionHash
    ) external onlyRole(ORACLE_ROLE) returns (uint256 tokenId) {
        require(to != address(0), "Invalid recipient");
        require(amount > 0, "Amount must be positive");
        require(bytes(metadataURI).length > 0, "Metadata URI required");
        require(submissionHash != bytes32(0), "Submission hash required");
        require(!processedSubmissionHashes[submissionHash], "Submission already minted");

        tokenId = _nextTokenId++;
        processedSubmissionHashes[submissionHash] = true;
        recMetadata[tokenId] = RECMetadata({
            metadataURI: metadataURI,
            retired: false,
            mintedAt: block.timestamp
        });

        _mint(to, tokenId, amount, "");
        emit RECMinted(tokenId, to, amount, submissionHash, metadataURI);
    }

    function listREC(uint256 tokenId, uint256 price) external nonReentrant {
        require(exists(tokenId), "REC does not exist");
        require(!recMetadata[tokenId].retired, "REC retired");
        require(price > 0, "Price must be positive");
        require(!listings[tokenId].active, "Already listed");

        uint256 ownerBalance = balanceOf(msg.sender, tokenId);
        require(ownerBalance > 0, "Not token owner");

        listings[tokenId] = Listing({
            seller: msg.sender,
            price: price,
            amount: ownerBalance,
            active: true
        });

        _safeTransferFrom(msg.sender, address(this), tokenId, ownerBalance, "");
        emit RECListed(tokenId, msg.sender, price, ownerBalance);
    }

    function buyREC(uint256 tokenId) external payable nonReentrant {
        Listing memory listing = listings[tokenId];
        require(listing.active, "Listing inactive");
        require(!recMetadata[tokenId].retired, "REC retired");
        require(msg.sender != listing.seller, "Cannot buy own listing");
        require(msg.value == listing.price, "Incorrect ETH payment");

        delete listings[tokenId];

        (bool paid, ) = payable(listing.seller).call{value: msg.value}("");
        require(paid, "Seller payment failed");

        _safeTransferFrom(address(this), msg.sender, tokenId, listing.amount, "");
        emit RECSold(tokenId, listing.seller, msg.sender, listing.price, listing.amount);
    }

    function retireREC(uint256 tokenId) external nonReentrant {
        require(exists(tokenId), "REC does not exist");
        require(!recMetadata[tokenId].retired, "Already retired");
        require(!listings[tokenId].active, "REC listed");

        uint256 holderBalance = balanceOf(msg.sender, tokenId);
        require(holderBalance > 0, "Not token owner");

        recMetadata[tokenId].retired = true;
        _burn(msg.sender, tokenId, holderBalance);
        emit RECRetired(tokenId, msg.sender, holderBalance);
    }

    function uri(uint256 tokenId) public view override returns (string memory) {
        require(exists(tokenId), "REC does not exist");
        return recMetadata[tokenId].metadataURI;
    }

    function nextTokenId() external view returns (uint256) {
        return _nextTokenId;
    }

    function isRetired(uint256 tokenId) external view returns (bool) {
        return recMetadata[tokenId].retired;
    }

    function _update(
        address from,
        address to,
        uint256[] memory ids,
        uint256[] memory values
    ) internal override(ERC1155, ERC1155Supply) {
        super._update(from, to, ids, values);
    }

    function supportsInterface(bytes4 interfaceId) public view override(ERC1155, ERC1155Holder, AccessControl) returns (bool) {
        return super.supportsInterface(interfaceId);
    }
}
