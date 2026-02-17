import express from 'express';
import { ethers } from 'ethers';
import { getContract } from '../config/contract.js';
import { logger } from '../utils/logger.js';

export function createMintRoutes(services) {
    const router = express.Router();
    const { signatureService, captchaService, securityService, provider, contractAddress } = services;

    /**
     * POST /api/mint/signature
     * Request a signature to mint NFTs
     */
    router.post('/signature', async (req, res) => {
        try {
            const { walletAddress, stageId, amount, captchaToken } = req.body;
            const userIP = req.ip || req.headers['x-forwarded-for'] || 'unknown';

            // 1. Validate inputs
            if (!walletAddress || !ethers.isAddress(walletAddress)) {
                return res.status(400).json({
                    success: false,
                    error: 'Invalid wallet address'
                });
            }

            if (typeof stageId !== 'number' || stageId < 0) {
                return res.status(400).json({
                    success: false,
                    error: 'Invalid stage ID'
                });
            }

            if (typeof amount !== 'number' || amount < 1 || amount > 100) {
                return res.status(400).json({
                    success: false,
                    error: 'Invalid amount (must be between 1-100)'
                });
            }

            // 2. Check if wallet is blacklisted
            const isBlacklisted = await securityService.isBlacklisted(walletAddress);
            if (isBlacklisted) {
                console.log(`🚫 Rejected blacklisted wallet: ${walletAddress}`);
                return res.status(403).json({
                    success: false,
                    error: 'Wallet not eligible for minting'
                });
            }

            // 3. Verify CAPTCHA
            const captchaResult = await captchaService.verify(captchaToken, userIP);

            if (!captchaResult.success) {
                logger.warn('CAPTCHA failed', { walletAddress, ip: userIP, error: captchaResult.error });
                return res.status(400).json({
                    success: false,
                    error: captchaResult.error || 'CAPTCHA verification failed',
                    captchaError: true
                });
            }

            // 4. Check IP rate limit
            const ipRateLimit = await securityService.checkIPRateLimit(
                userIP,
                parseInt(process.env.IP_RATE_LIMIT_MAX_REQUESTS) || 10,
                parseInt(process.env.IP_RATE_LIMIT_WINDOW_SECONDS) || 300
            );

            if (!ipRateLimit.allowed) {
                logger.warn('IP rate limit exceeded', { ip: userIP, walletAddress });
                return res.status(429).json({
                    success: false,
                    error: `Too many requests from this IP. Try again in ${ipRateLimit.resetIn} seconds.`,
                    resetIn: ipRateLimit.resetIn,
                    rateLimitError: true
                });
            }

            // 5. Check wallet rate limit
            const rateLimitResult = await securityService.checkWalletRateLimit(
                walletAddress,
                parseInt(process.env.WALLET_RATE_LIMIT_MAX_REQUESTS) || 5,
                parseInt(process.env.WALLET_RATE_LIMIT_WINDOW_SECONDS) || 600
            );

            if (!rateLimitResult.allowed) {
                logger.warn('Wallet rate limit exceeded', { walletAddress, ip: userIP });
                return res.status(429).json({
                    success: false,
                    error: `Too many signature requests. Try again in ${rateLimitResult.resetIn} seconds.`,
                    resetIn: rateLimitResult.resetIn,
                    rateLimitError: true
                });
            }

            // 5. Validate wallet (balance, etc.)
            const walletValidation = await securityService.validateWallet(walletAddress, {
                minBalance: '0.01',  // Require at least 0.01 ETH for gas
                minTxCount: 0,       // Set to 5+ to filter very new wallets
                checkContractCode: false
            });

            if (!walletValidation.valid) {
                return res.status(400).json({
                    success: false,
                    error: walletValidation.reason,
                    walletError: true
                });
            }

            // 6. Verify stage eligibility on-chain (optional but recommended)
            try {
                const contract = getContract(contractAddress, provider);
                const eligibility = await contract.canUserMint(stageId, walletAddress, amount);

                if (!eligibility.eligible) {
                    return res.status(400).json({
                        success: false,
                        error: eligibility.reason,
                        onChainError: true
                    });
                }
            } catch (error) {
                console.error('Error checking on-chain eligibility:', error.message);
                // Continue anyway - let the contract handle final validation
            }

            // 7. Generate signature
            const signatureData = await signatureService.generateSignature(
                walletAddress,
                stageId,
                amount,
                parseInt(process.env.SIGNATURE_EXPIRATION_SECONDS) || 600
            );

            // 8. Log the request
            await securityService.logMintRequest({
                walletAddress,
                stageId,
                amount,
                ip: userIP,
                nonce: signatureData.nonce,
                captchaScore: captchaResult.score || null
            });

            logger.info('Signature generated', { walletAddress, stageId, amount, ip: userIP });

            // 9. Return signature
            res.json({
                success: true,
                data: {
                    nonce: signatureData.nonce,
                    expirationTime: signatureData.expirationTime,
                    signature: signatureData.signature
                },
                meta: {
                    requestsRemaining: rateLimitResult.limit - rateLimitResult.count,
                    expiresIn: signatureData.expirationTime - Math.floor(Date.now() / 1000)
                }
            });

        } catch (error) {
            logger.error('Error generating signature', { error: error.message, stack: error.stack, walletAddress });
            res.status(500).json({
                success: false,
                error: 'Internal server error',
                message: process.env.NODE_ENV === 'development' ? error.message : undefined
            });
        }
    });

    /**
     * GET /api/mint/stages
     * Get all active mint stages
     */
    router.get('/stages', async (req, res) => {
        try {
            const contract = getContract(contractAddress, provider);

            // Get all stages
            const allStagesData = await contract.getAllStages();

            const stages = allStagesData[0].map((_, index) => ({
                id: allStagesData[0][index].toString(),
                name: allStagesData[1][index],
                price: ethers.formatEther(allStagesData[2][index]),
                maxSupply: allStagesData[3][index].toString(),
                minted: allStagesData[4][index].toString(),
                isActive: allStagesData[5][index],
                remaining: (allStagesData[3][index] - allStagesData[4][index]).toString()
            }));

            res.json({
                success: true,
                data: stages
            });

        } catch (error) {
            console.error('Error fetching stages:', error);
            res.status(500).json({
                success: false,
                error: 'Failed to fetch mint stages'
            });
        }
    });

    /**
     * GET /api/mint/stage/:stageId
     * Get details for a specific stage
     */
    router.get('/stage/:stageId', async (req, res) => {
        try {
            const stageId = parseInt(req.params.stageId);
            const contract = getContract(contractAddress, provider);

            const stageData = await contract.mintStages(stageId);

            res.json({
                success: true,
                data: {
                    id: stageId,
                    name: stageData.name,
                    price: ethers.formatEther(stageData.price),
                    priceWei: stageData.price.toString(),
                    maxSupply: stageData.maxSupply.toString(),
                    maxPerWallet: stageData.maxPerWallet.toString(),
                    minted: stageData.minted.toString(),
                    remaining: (stageData.maxSupply - stageData.minted).toString(),
                    isActive: stageData.isActive,
                    requiresAllowlist: stageData.requiresAllowlist,
                    isGTD: stageData.isGTD,
                    startTime: stageData.startTime.toString(),
                    endTime: stageData.endTime.toString()
                }
            });

        } catch (error) {
            console.error('Error fetching stage:', error);
            res.status(500).json({
                success: false,
                error: 'Failed to fetch stage details'
            });
        }
    });

    /**
     * GET /api/mint/user/:address
     * Get user's mint allowance for all stages
     */
    router.get('/user/:address', async (req, res) => {
        try {
            const { address } = req.params;

            if (!ethers.isAddress(address)) {
                return res.status(400).json({
                    success: false,
                    error: 'Invalid address'
                });
            }

            const contract = getContract(contractAddress, provider);
            const activeStages = await contract.getActiveStages();

            const userStages = [];

            for (const stageId of activeStages) {
                const allowance = await contract.getUserMintAllowance(stageId, address);
                const stage = await contract.mintStages(stageId);

                userStages.push({
                    stageId: stageId.toString(),
                    name: stage.name,
                    maxAllowed: allowance.maxAllowed.toString(),
                    alreadyMinted: allowance.alreadyMinted.toString(),
                    canStillMint: allowance.canStillMint.toString(),
                    isAllowlisted: allowance.isAllowlisted,
                    price: ethers.formatEther(stage.price)
                });
            }

            res.json({
                success: true,
                data: {
                    address,
                    stages: userStages
                }
            });

        } catch (error) {
            console.error('Error fetching user data:', error);
            res.status(500).json({
                success: false,
                error: 'Failed to fetch user data'
            });
        }
    });

    /**
     * GET /api/mint/config
     * Get backend configuration (signer address, etc.)
     */
    router.get('/config', async (req, res) => {
        try {
            const contract = getContract(contractAddress, provider);
            const contractSigner = await contract.backendSigner();
            const serviceSigner = signatureService.getSignerAddress();

            const match = contractSigner.toLowerCase() === serviceSigner.toLowerCase();

            res.json({
                success: true,
                data: {
                    contractAddress,
                    chainId: parseInt(process.env.CHAIN_ID),
                    backendSigner: serviceSigner,
                    contractBackendSigner: contractSigner,
                    signerMatch: match,
                    captchaEnabled: captchaService.isEnabled(),
                    captchaProvider: captchaService.provider
                },
                warning: !match ? 'Backend signer does not match contract signer! Call setBackendSigner on contract.' : null
            });

        } catch (error) {
            console.error('Error fetching config:', error);
            res.status(500).json({
                success: false,
                error: 'Failed to fetch configuration'
            });
        }
    });

    return router;
}