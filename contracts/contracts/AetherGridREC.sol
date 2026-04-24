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
    }

    uint256 public nextRecId = 1;
    uint256 public totalMinted;
    uint256 public totalSold;
    uint256 public totalVolume;

    mapping(uint256 => REC) public recs;
    mapping(address => uint256[]) private _userRecs;
    mapping(uint256 => uint256) private _userRecIndex;
    uint256[] private _listedRecIds;
    mapping(uint256 => uint256) private _listedRecIndex;

    event REC_Minted(uint256 indexed recId, address indexed owner, uint256 energy, uint256 mintedAt);
    event REC_Listed(uint256 indexed recId, address indexed owner, uint256 price);
    event REC_Sold(uint256 indexed recId, address indexed seller, address indexed buyer, uint256 price);

    function mintREC(uint256 energy) external returns (uint256 recId) {
        require(energy > 0, "Energy must be > 0");

        recId = nextRecId++;
        recs[recId] = REC({
            id: recId,
            owner: msg.sender,
            energy: energy,
            isListed: false,
            price: 0,
            mintedAt: block.timestamp
        });

        _addUserRec(msg.sender, recId);
        totalMinted += 1;

        emit REC_Minted(recId, msg.sender, energy, block.timestamp);
    }

    function listREC(uint256 recId, uint256 price) external {
        require(price > 0, "Price must be > 0");

        REC storage rec = recs[recId];
        require(rec.id != 0, "REC not found");
        require(rec.owner == msg.sender, "Only owner can list");
        require(!rec.isListed, "REC already listed");

        rec.isListed = true;
        rec.price = price;
        _addListedRec(recId);

        emit REC_Listed(recId, msg.sender, price);
    }

    function buyREC(uint256 recId) external payable nonReentrant {
        REC storage rec = recs[recId];
        require(rec.id != 0, "REC not found");
        require(rec.isListed, "REC is not listed");
        require(rec.owner != msg.sender, "Cannot buy own REC");
        require(msg.value == rec.price, "Incorrect payment");

        address seller = rec.owner;
        uint256 price = rec.price;

        _removeUserRec(seller, recId);
        _addUserRec(msg.sender, recId);
        _removeListedRec(recId);

        rec.owner = msg.sender;
        rec.isListed = false;
        rec.price = 0;

        totalSold += 1;
        totalVolume += price;

        (bool sent, ) = payable(seller).call{value: msg.value}("");
        require(sent, "Payment failed");

        emit REC_Sold(recId, seller, msg.sender, price);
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

    function getAllRECIds() external view returns (uint256[] memory) {
        uint256[] memory ids = new uint256[](nextRecId - 1);
        for (uint256 i = 1; i < nextRecId; i++) {
            ids[i - 1] = i;
        }
        return ids;
    }

    function _addUserRec(address user, uint256 recId) private {
        _userRecIndex[recId] = _userRecs[user].length;
        _userRecs[user].push(recId);
    }

    function _removeUserRec(address user, uint256 recId) private {
        uint256 lastIndex = _userRecs[user].length - 1;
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
