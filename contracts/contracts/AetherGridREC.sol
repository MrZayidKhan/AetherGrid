// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

contract AetherGridREC is ReentrancyGuard {
    struct REC {
        uint256 id;
        address owner;
        uint256 energy;
        bool isListed;
        uint256 price;
        uint256 mintedAt;
        string plant;
        string location;
        string sourceType;
        uint256 timestamp;
        uint256 totalEnergy;
        uint256 availableEnergy;
        uint256 pricePerUnit;
        uint256 parentRecId;
    }

    uint256 public nextRecId = 1;
    uint256 public totalMinted;
    uint256 public totalSold;
    uint256 public totalVolume;
    uint256 public totalTransactions;
    uint256 public totalEnergyTraded;

    mapping(uint256 => REC) public recs;
    mapping(address => uint256[]) private _userRecs;
    mapping(uint256 => uint256) private _userRecIndex;
    uint256[] private _listedRecIds;
    mapping(uint256 => uint256) private _listedRecIndex;
    address[] private _knownUsers;
    mapping(address => bool) private _knownUserLookup;

    event REC_Minted(uint256 indexed recId, address indexed owner, uint256 energy, uint256 mintedAt);
    event REC_Listed(uint256 indexed recId, address indexed owner, uint256 price);
    event REC_Sold(uint256 indexed recId, address indexed seller, address indexed buyer, uint256 price);
    event REC_MetadataAttached(
        uint256 indexed recId,
        string plant,
        string location,
        string sourceType,
        uint256 timestamp
    );
    event REC_FractionSold(
        uint256 indexed sourceRecId,
        uint256 indexed buyerRecId,
        address indexed seller,
        address buyer,
        uint256 amount,
        uint256 pricePerUnit,
        uint256 totalPrice
    );

    function mintREC(uint256 energy) external returns (uint256 recId) {
        recId = _createPrimaryREC(msg.sender, energy, "Grid Node", "Unspecified", "renewable");
    }

    function mintREC(
        uint256 energy,
        string calldata plant,
        string calldata location,
        string calldata sourceType
    ) external returns (uint256 recId) {
        recId = _createPrimaryREC(msg.sender, energy, plant, location, sourceType);
    }

    function listREC(uint256 recId, uint256 price) external {
        require(price > 0, "Price must be > 0");

        REC storage rec = recs[recId];
        require(rec.id != 0, "REC not found");
        require(rec.owner == msg.sender, "Only owner can list");
        require(rec.availableEnergy > 0, "REC has no energy");
        require(!rec.isListed, "REC already listed");

        rec.isListed = true;
        rec.price = price;
        rec.pricePerUnit = price;
        _addListedRec(recId);

        emit REC_Listed(recId, msg.sender, price);
    }

    function buyREC(uint256 recId) external payable nonReentrant {
        REC storage rec = recs[recId];
        require(rec.id != 0, "REC not found");
        _buyREC(recId, rec.availableEnergy);
    }

    function buyREC(uint256 recId, uint256 amount) external payable nonReentrant {
        _buyREC(recId, amount);
    }

    function fetchUserRECs(address user) external view returns (REC[] memory) {
        uint256[] storage ids = _userRecs[user];
        REC[] memory result = new REC[](ids.length);
        for (uint256 i = 0; i < ids.length; i++) {
            result[i] = recs[ids[i]];
        }
        return result;
    }

    function fetchListedRECs() external view returns (REC[] memory) {
        REC[] memory result = new REC[](_listedRecIds.length);
        for (uint256 i = 0; i < _listedRecIds.length; i++) {
            result[i] = recs[_listedRecIds[i]];
        }
        return result;
    }

    function fetchKnownUsers() external view returns (address[] memory) {
        return _knownUsers;
    }

    function getAllRECIds() external view returns (uint256[] memory) {
        uint256[] memory ids = new uint256[](nextRecId - 1);
        for (uint256 i = 1; i < nextRecId; i++) {
            ids[i - 1] = i;
        }
        return ids;
    }

    function _buyREC(uint256 recId, uint256 amount) private {
        REC storage rec = recs[recId];
        require(rec.id != 0, "REC not found");
        require(rec.isListed, "REC is not listed");
        require(rec.owner != msg.sender, "Cannot buy own REC");
        require(amount > 0, "Amount must be > 0");
        require(amount <= rec.availableEnergy, "Amount exceeds available");

        uint256 pricePerUnit = rec.pricePerUnit;
        uint256 totalPrice = amount * pricePerUnit;
        require(msg.value == totalPrice, "Incorrect payment");

        address seller = rec.owner;
        uint256 remainingEnergy = rec.availableEnergy - amount;

        rec.availableEnergy = remainingEnergy;
        rec.energy = remainingEnergy;

        if (remainingEnergy == 0) {
            rec.isListed = false;
            rec.price = 0;
            rec.pricePerUnit = 0;
            _removeListedRec(recId);
            _removeUserRec(seller, recId);
        }

        uint256 buyerRecId = _createREC(
            msg.sender,
            amount,
            rec.plant,
            rec.location,
            rec.sourceType,
            recId,
            false
        );

        totalSold += 1;
        totalTransactions += 1;
        totalVolume += totalPrice;
        totalEnergyTraded += amount;

        (bool sent, ) = payable(seller).call{value: msg.value}("");
        require(sent, "Payment failed");

        emit REC_Sold(recId, seller, msg.sender, totalPrice);
        emit REC_FractionSold(recId, buyerRecId, seller, msg.sender, amount, pricePerUnit, totalPrice);
    }

    function _createPrimaryREC(
        address owner,
        uint256 energy,
        string memory plant,
        string memory location,
        string memory sourceType
    ) private returns (uint256 recId) {
        recId = _createREC(owner, energy, plant, location, sourceType, 0, true);
        totalMinted += 1;
        emit REC_Minted(recId, owner, energy, block.timestamp);
    }

    function _createREC(
        address owner,
        uint256 energy,
        string memory plant,
        string memory location,
        string memory sourceType,
        uint256 parentRecId,
        bool emitMetadataEvent
    ) private returns (uint256 recId) {
        require(energy > 0, "Energy must be > 0");

        recId = nextRecId++;
        recs[recId] = REC({
            id: recId,
            owner: owner,
            energy: energy,
            isListed: false,
            price: 0,
            mintedAt: block.timestamp,
            plant: plant,
            location: location,
            sourceType: sourceType,
            timestamp: block.timestamp,
            totalEnergy: energy,
            availableEnergy: energy,
            pricePerUnit: 0,
            parentRecId: parentRecId
        });

        _registerUser(owner);
        _addUserRec(owner, recId);

        if (emitMetadataEvent) {
            emit REC_MetadataAttached(recId, plant, location, sourceType, block.timestamp);
        }
    }

    function _registerUser(address user) private {
        if (_knownUserLookup[user]) return;
        _knownUserLookup[user] = true;
        _knownUsers.push(user);
    }

    function _addUserRec(address user, uint256 recId) private {
        _userRecIndex[recId] = _userRecs[user].length;
        _userRecs[user].push(recId);
    }

    function _removeUserRec(address user, uint256 recId) private {
        uint256 length = _userRecs[user].length;
        require(length > 0, "User owns no RECs");

        uint256 lastIndex = length - 1;
        uint256 index = _userRecIndex[recId];

        if (index != lastIndex) {
            uint256 lastRecId = _userRecs[user][lastIndex];
            _userRecs[user][index] = lastRecId;
            _userRecIndex[lastRecId] = index;
        }

        _userRecs[user].pop();
        delete _userRecIndex[recId];
    }

    function _addListedRec(uint256 recId) private {
        _listedRecIndex[recId] = _listedRecIds.length;
        _listedRecIds.push(recId);
    }

    function _removeListedRec(uint256 recId) private {
        uint256 lastIndex = _listedRecIds.length - 1;
        uint256 index = _listedRecIndex[recId];

        if (index != lastIndex) {
            uint256 lastRecId = _listedRecIds[lastIndex];
            _listedRecIds[index] = lastRecId;
            _listedRecIndex[lastRecId] = index;
        }

        _listedRecIds.pop();
        delete _listedRecIndex[recId];
    }
}
