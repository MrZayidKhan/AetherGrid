export const AETHERGRID_ABI = [
  "event REC_Minted(uint256 indexed recId, address indexed owner, uint256 energy, uint256 mintedAt)",
  "event REC_Listed(uint256 indexed recId, address indexed owner, uint256 price)",
  "event REC_Sold(uint256 indexed recId, address indexed seller, address indexed buyer, uint256 price)",
  "event REC_MetadataAttached(uint256 indexed recId, string plant, string location, string sourceType, uint256 timestamp)",
  "event REC_FractionSold(uint256 indexed sourceRecId, uint256 indexed buyerRecId, address indexed seller, address buyer, uint256 amount, uint256 pricePerUnit, uint256 totalPrice)",
  "function totalMinted() view returns (uint256)",
  "function totalSold() view returns (uint256)",
  "function totalVolume() view returns (uint256)",
  "function totalTransactions() view returns (uint256)",
  "function totalEnergyTraded() view returns (uint256)",
  "function fetchKnownUsers() view returns (address[] memory)",
  "function fetchUserRECs(address user) view returns ((uint256 id, address owner, uint256 energy, bool isListed, uint256 price, uint256 mintedAt, string plant, string location, string sourceType, uint256 timestamp, uint256 totalEnergy, uint256 availableEnergy, uint256 pricePerUnit, uint256 parentRecId)[] memory)",
  "function fetchListedRECs() view returns ((uint256 id, address owner, uint256 energy, bool isListed, uint256 price, uint256 mintedAt, string plant, string location, string sourceType, uint256 timestamp, uint256 totalEnergy, uint256 availableEnergy, uint256 pricePerUnit, uint256 parentRecId)[] memory)",
  "function getAllRECIds() view returns (uint256[] memory)",
  "function recs(uint256 recId) view returns (uint256 id, address owner, uint256 energy, bool isListed, uint256 price, uint256 mintedAt, string plant, string location, string sourceType, uint256 timestamp, uint256 totalEnergy, uint256 availableEnergy, uint256 pricePerUnit, uint256 parentRecId)"
];
