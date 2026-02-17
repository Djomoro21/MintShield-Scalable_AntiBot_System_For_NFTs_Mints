import { ethers } from 'ethers';

// Contract ABI - Only the functions we need
export const CONTRACT_ABI = [
    // Read functions
    "function mintStages(uint256) view returns (string name, uint256 price, uint256 maxSupply, uint256 maxPerWallet, uint256 minted, bool isActive, bool requiresAllowlist, bool isGTD, uint256 startTime, uint256 endTime)",
    "function getActiveStages() view returns (uint256[])",
    "function getAllStages() view returns (uint256[] stageIds, string[] names, uint256[] prices, uint256[] maxSupplies, uint256[] mintedAmounts, bool[] activeStatuses)",
    "function canUserMint(uint256 stageId, address user, uint256 amount) view returns (bool eligible, string reason)",
    "function getUserMintAllowance(uint256 stageId, address user) view returns (uint256 maxAllowed, uint256 alreadyMinted, uint256 canStillMint, bool isAllowlisted)",
    "function backendSigner() view returns (address)",
    "function _totalMinted() view returns (uint256)",
    "function maxTotalSupply() view returns (uint256)",

    // Write functions
    "function mintWithPermission(uint256 stageId, uint256 amount, uint256 nonce, uint256 expirationTime, bytes signature) payable",
    "function mint(uint256 stageId, uint256 amount) payable"
];

// EIP-712 Domain
export function getDomain(contractAddress, chainId) {
    return {
        name: "Genesis NFT", // Matches contract deployment script
        version: "1",
        chainId: chainId,
        verifyingContract: contractAddress
    };
}

// EIP-712 Types
export const MINT_PERMISSION_TYPES = {
    MintPermission: [
        { name: "minterAddress", type: "address" },
        { name: "stageId", type: "uint256" },
        { name: "amount", type: "uint256" },
        { name: "nonce", type: "uint256" },
        { name: "expirationTime", type: "uint256" }
    ]
};

// Helper to create provider
export function getProvider(rpcUrl) {
    return new ethers.JsonRpcProvider(rpcUrl);
}

// Helper to create contract instance
export function getContract(contractAddress, provider) {
    return new ethers.Contract(contractAddress, CONTRACT_ABI, provider);
}