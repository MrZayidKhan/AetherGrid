export const AETHERGRID_ABI = [
  "event REC_Minted(uint256 indexed recId, address indexed owner, uint256 energy, uint256 mintedAt)",
  "event REC_Listed(uint256 indexed recId, address indexed owner, uint256 price)",
  "event REC_Sold(uint256 indexed recId, address indexed seller, address indexed buyer, uint256 price)",
  "function totalMinted() view returns (uint256)",
  "function totalSold() view returns (uint256)",
  "function totalVolume() view returns (uint256)",
  "function getAllRECIds() view returns (uint256[] memory)",
  "function recs(uint256 recId) view returns (uint256 id, address owner, uint256 energy, bool isListed, uint256 price, uint256 mintedAt)"
];
