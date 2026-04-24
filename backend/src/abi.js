export const AETHERGRID_ABI = [
  "event RECMinted(uint256 indexed tokenId, address indexed owner, uint256 amount, bytes32 indexed submissionHash, string metadataURI)",
  "event RECListed(uint256 indexed tokenId, address indexed seller, uint256 price, uint256 amount)",
  "event RECSold(uint256 indexed tokenId, address indexed seller, address indexed buyer, uint256 price, uint256 amount)",
  "event RECRetired(uint256 indexed tokenId, address indexed owner, uint256 amount)",
  "function mintREC(address to, uint256 amount, string metadataURI, bytes32 submissionHash) external returns (uint256)",
  "function listREC(uint256 tokenId, uint256 price) external",
  "function buyREC(uint256 tokenId) external payable",
  "function retireREC(uint256 tokenId) external",
  "function listings(uint256 tokenId) view returns (address seller, uint256 price, uint256 amount, bool active)",
  "function uri(uint256 tokenId) view returns (string)",
  "function nextTokenId() view returns (uint256)",
  "function isRetired(uint256 tokenId) view returns (bool)",
  "function processedSubmissionHashes(bytes32 submissionHash) view returns (bool)"
];
