import { ethers } from 'ethers';
import { getDomain, MINT_PERMISSION_TYPES } from '../config/contract.js';

export class SignatureService {
    constructor(privateKey, contractAddress, chainId) {
        if (!privateKey || privateKey === 'your_backend_private_key_here') {
            throw new Error('BACKEND_PRIVATE_KEY not configured');
        }
        
        this.wallet = new ethers.Wallet(privateKey);
        this.contractAddress = contractAddress;
        this.chainId = chainId;
        this.domain = getDomain(contractAddress, chainId);
        this.types = MINT_PERMISSION_TYPES;
        
        console.log(`✅ Signature service initialized`);
        console.log(`   Backend signer address: ${this.wallet.address}`);
        console.log(`   Contract: ${contractAddress}`);
        console.log(`   Chain ID: ${chainId}`);
    }
    
    /**
     * Generate a unique nonce
     * Uses timestamp + random to ensure uniqueness
     */
    generateNonce() {
        const timestamp = BigInt(Date.now());
        const random = BigInt(Math.floor(Math.random() * 1000000));
        return (timestamp * 1000000n + random).toString();
    }
    
    /**
     * Generate expiration time
     * @param {number} secondsFromNow - How long signature is valid
     */
    generateExpirationTime(secondsFromNow = 600) {
        return Math.floor(Date.now() / 1000) + secondsFromNow;
    }
    
    /**
     * Generate a signature for minting
     * @param {string} minterAddress - User's wallet address
     * @param {number} stageId - Mint stage ID
     * @param {number} amount - Number of NFTs to mint
     * @param {number} expirationSeconds - Signature validity duration
     */
    async generateSignature(minterAddress, stageId, amount, expirationSeconds = 600) {
        // Validate inputs
        if (!ethers.isAddress(minterAddress)) {
            throw new Error('Invalid minter address');
        }
        
        if (typeof stageId !== 'number' || stageId < 0) {
            throw new Error('Invalid stage ID');
        }
        
        if (typeof amount !== 'number' || amount < 1 || amount > 100) {
            throw new Error('Invalid amount');
        }
        
        // Generate nonce and expiration
        const nonce = this.generateNonce();
        const expirationTime = this.generateExpirationTime(expirationSeconds);
        
        // Create the message to sign
        const message = {
            minterAddress: minterAddress,
            stageId: stageId,
            amount: amount,
            nonce: nonce,
            expirationTime: expirationTime
        };
        
        // Sign using EIP-712
        const signature = await this.wallet.signTypedData(
            this.domain,
            this.types,
            message
        );
        
        console.log(`📝 Signature generated for ${minterAddress}:`, {
            stageId,
            amount,
            nonce: nonce.substring(0, 10) + '...',
            expiresIn: `${expirationSeconds}s`
        });
        
        return {
            nonce: nonce,
            expirationTime: expirationTime,
            signature: signature,
            minterAddress: minterAddress,
            stageId: stageId,
            amount: amount
        };
    }
    
    /**
     * Verify a signature (for testing purposes)
     */
    async verifySignature(signatureData) {
        const message = {
            minterAddress: signatureData.minterAddress,
            stageId: signatureData.stageId,
            amount: signatureData.amount,
            nonce: signatureData.nonce,
            expirationTime: signatureData.expirationTime
        };
        
        const recoveredAddress = ethers.verifyTypedData(
            this.domain,
            this.types,
            message,
            signatureData.signature
        );
        
        return recoveredAddress.toLowerCase() === this.wallet.address.toLowerCase();
    }
    
    /**
     * Get the signer address (useful for contract setup verification)
     */
    getSignerAddress() {
        return this.wallet.address;
    }
}