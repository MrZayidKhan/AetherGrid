// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

contract AetherGridREC is ReentrancyGuard {
    enum Role {
        NONE,
        PRODUCER,
        BUYER,
        ADMIN
    }

    enum ActionType {
        MINT,
        LIST,
        BUY
    }

    struct REC {
        address owner;
        uint256 energyAmount;
        string location;
        uint256 timestamp;
        bool listed;
        bool exists;
    }

    struct Listing {
        address seller;
        uint256 price;
        bool active;
    }

    struct Trade {
        uint256 tokenId;
        address seller;
        address buyer;
        uint256 price;
        uint256 timestamp;
    }

    struct HistoryItem {
        ActionType actionType;
        uint256 tokenId;
        address actor;
        address counterparty;
        uint256 amount;
        uint256 timestamp;
    }

    uint256 public nextTokenId = 1;
    uint256 public totalMinted;
    uint256 public totalSold;
    uint256 public totalVolumeTraded;

    mapping(address => Role) public roles;
    mapping(uint256 => REC) public recs;
    mapping(uint256 => Listing) public listings;
    mapping(address => uint256[]) private _ownedTokenIds;
    mapping(uint256 => uint256) private _ownedTokenIndex;
    mapping(address => uint256) public userRecCount;

    address[] private _allUsers;
    mapping(address => bool) private _seenUser;

    uint256[] private _listedTokenIds;
    mapping(uint256 => uint256) private _listedTokenIndex;

    Trade[] private _trades;
    HistoryItem[] private _history;

    event RoleUpdated(address indexed user, Role indexed role);
    event REC_Minted(
        uint256 indexed tokenId,
        address indexed owner,
        uint256 energyAmount,
        string location,
        uint256 timestamp
    );
    event REC_Listed(uint256 indexed tokenId, address indexed owner, uint256 price);
    event REC_Sold(uint256 indexed tokenId, address indexed seller, address indexed buyer, uint256 price);

    modifier onlyAdmin() {
        require(roles[msg.sender] == Role.ADMIN, "Admin only");
        _;
    }

    modifier onlyProducer() {
        require(roles[msg.sender] == Role.PRODUCER || roles[msg.sender] == Role.ADMIN, "Producer only");
        _;
    }

    modifier onlyBuyer() {
        require(
            roles[msg.sender] == Role.BUYER || roles[msg.sender] == Role.PRODUCER || roles[msg.sender] == Role.ADMIN,
            "Buyer only"
        );
        _;
    }

    modifier onlyRegistered() {
        require(roles[msg.sender] != Role.NONE, "Role required");
        _;
    }

    constructor(address[] memory adminAddresses) {
        roles[msg.sender] = Role.ADMIN;
        _trackUser(msg.sender);
        emit RoleUpdated(msg.sender, Role.ADMIN);

        for (uint256 i = 0; i < adminAddresses.length; i++) {
            address admin = adminAddresses[i];
            require(admin != address(0), "Invalid admin");
            roles[admin] = Role.ADMIN;
            _trackUser(admin);
            emit RoleUpdated(admin, Role.ADMIN);
        }
    }

    function registerAsProducer() external {
        require(roles[msg.sender] != Role.ADMIN, "Admin role immutable");
        roles[msg.sender] = Role.PRODUCER;
        _trackUser(msg.sender);
        emit RoleUpdated(msg.sender, Role.PRODUCER);
    }

    function registerAsBuyer() external {
        require(roles[msg.sender] != Role.ADMIN, "Admin role immutable");
        roles[msg.sender] = Role.BUYER;
        _trackUser(msg.sender);
        emit RoleUpdated(msg.sender, Role.BUYER);
    }

    function setRole(address user, Role role) external onlyAdmin {
        require(user != address(0), "Invalid user");
        require(role != Role.NONE, "Role required");
        roles[user] = role;
        _trackUser(user);
        emit RoleUpdated(user, role);
    }

    function mintREC(uint256 energyAmount, string calldata location) external onlyProducer returns (uint256 tokenId) {
        require(energyAmount > 0, "Energy must be > 0");
        require(bytes(location).length > 0, "Location required");

        tokenId = nextTokenId++;
        recs[tokenId] = REC({
            owner: msg.sender,
            energyAmount: energyAmount,
            location: location,
            timestamp: block.timestamp,
            listed: false,
            exists: true
        });

        totalMinted += 1;
        _addOwnedToken(msg.sender, tokenId);
        _trackUser(msg.sender);
        _history.push(
            HistoryItem({
                actionType: ActionType.MINT,
                tokenId: tokenId,
                actor: msg.sender,
                counterparty: address(0),
                amount: energyAmount,
                timestamp: block.timestamp
            })
        );

        emit REC_Minted(tokenId, msg.sender, energyAmount, location, block.timestamp);
    }

    function listREC(uint256 tokenId, uint256 price) external onlyRegistered {
        require(price > 0, "Price must be > 0");
        REC storage rec = recs[tokenId];
        require(rec.exists, "REC not found");
        require(rec.owner == msg.sender, "Not REC owner");
        require(!rec.listed, "Already listed");

        rec.listed = true;
        listings[tokenId] = Listing({
            seller: msg.sender,
            price: price,
            active: true
        });
        _addListedToken(tokenId);
        _history.push(
            HistoryItem({
                actionType: ActionType.LIST,
                tokenId: tokenId,
                actor: msg.sender,
                counterparty: address(0),
                amount: price,
                timestamp: block.timestamp
            })
        );

        emit REC_Listed(tokenId, msg.sender, price);
    }

    function buyREC(uint256 tokenId) external payable nonReentrant onlyBuyer {
        Listing memory listing = listings[tokenId];
        require(listing.active, "Listing inactive");
        require(msg.sender != listing.seller, "Cannot buy own REC");
        require(msg.value == listing.price, "Incorrect payment");

        REC storage rec = recs[tokenId];
        require(rec.exists, "REC not found");
        require(rec.owner == listing.seller, "Seller no longer owns REC");

        delete listings[tokenId];
        rec.listed = false;
        _removeListedToken(tokenId);

        _removeOwnedToken(listing.seller, tokenId);
        _addOwnedToken(msg.sender, tokenId);
        rec.owner = msg.sender;
        _trackUser(msg.sender);

        totalSold += 1;
        totalVolumeTraded += msg.value;
        _trades.push(
            Trade({
                tokenId: tokenId,
                seller: listing.seller,
                buyer: msg.sender,
                price: listing.price,
                timestamp: block.timestamp
            })
        );
        _history.push(
            HistoryItem({
                actionType: ActionType.BUY,
                tokenId: tokenId,
                actor: msg.sender,
                counterparty: listing.seller,
                amount: listing.price,
                timestamp: block.timestamp
            })
        );

        (bool paid, ) = payable(listing.seller).call{value: msg.value}("");
        require(paid, "Payment failed");

        emit REC_Sold(tokenId, listing.seller, msg.sender, listing.price);
    }

    function fetchUserRECs(address user) external view returns (uint256[] memory) {
        return _ownedTokenIds[user];
    }

    function fetchMarketplaceRECs() external view returns (uint256[] memory) {
        return _listedTokenIds;
    }

    function getAllUsers() external view returns (address[] memory) {
        return _allUsers;
    }

    function getTradeHistory() external view returns (Trade[] memory) {
        return _trades;
    }

    function getHistory() external view returns (HistoryItem[] memory) {
        return _history;
    }

    function getRECDetails(uint256 tokenId) external view returns (REC memory) {
        require(recs[tokenId].exists, "REC not found");
        return recs[tokenId];
    }

    function _trackUser(address user) private {
        if (!_seenUser[user]) {
            _seenUser[user] = true;
            _allUsers.push(user);
        }
    }

    function _addOwnedToken(address owner, uint256 tokenId) private {
        _ownedTokenIndex[tokenId] = _ownedTokenIds[owner].length;
        _ownedTokenIds[owner].push(tokenId);
        userRecCount[owner] += 1;
    }

    function _removeOwnedToken(address owner, uint256 tokenId) private {
        uint256 lastIndex = _ownedTokenIds[owner].length - 1;
        uint256 index = _ownedTokenIndex[tokenId];

        if (index != lastIndex) {
            uint256 lastTokenId = _ownedTokenIds[owner][lastIndex];
            _ownedTokenIds[owner][index] = lastTokenId;
            _ownedTokenIndex[lastTokenId] = index;
        }

        _ownedTokenIds[owner].pop();
        delete _ownedTokenIndex[tokenId];
        userRecCount[owner] -= 1;
    }

    function _addListedToken(uint256 tokenId) private {
        _listedTokenIndex[tokenId] = _listedTokenIds.length;
        _listedTokenIds.push(tokenId);
    }

    function _removeListedToken(uint256 tokenId) private {
        uint256 lastIndex = _listedTokenIds.length - 1;
        uint256 index = _listedTokenIndex[tokenId];

        if (index != lastIndex) {
            uint256 lastTokenId = _listedTokenIds[lastIndex];
            _listedTokenIds[index] = lastTokenId;
            _listedTokenIndex[lastTokenId] = index;
        }

        _listedTokenIds.pop();
        delete _listedTokenIndex[tokenId];
    }
}
