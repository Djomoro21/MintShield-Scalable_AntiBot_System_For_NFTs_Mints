import { ethers } from 'ethers';

export class SecurityService {
    constructor(redis, provider) {
        this.redis = redis;
        this.provider = provider;
        this.useRedis = !!redis;

        // In-memory fallback if Redis not available
        this.inMemoryStore = {
            walletLimits: new Map(),
            ipLimits: new Map()
        };

        if (!this.useRedis) {
            console.warn('⚠️  Redis not configured - using in-memory rate limiting (not suitable for production with multiple servers)');
        }

        console.log(`✅ Security service initialized (${this.useRedis ? 'Redis' : 'In-Memory'})`);
    }

    /**
     * Check wallet rate limit
     * Prevents single wallet from requesting too many signatures
     */
    async checkWalletRateLimit(walletAddress, maxRequests = 5, windowSeconds = 600) {
        const key = `ratelimit:wallet:${walletAddress.toLowerCase()}`;

        if (this.useRedis) {
            try {
                const count = await this.redis.incr(key);

                if (count === 1) {
                    await this.redis.expire(key, windowSeconds);
                }

                if (count > maxRequests) {
                    const ttl = await this.redis.ttl(key);
                    return {
                        allowed: false,
                        count: count,
                        limit: maxRequests,
                        resetIn: ttl
                    };
                }

                return {
                    allowed: true,
                    count: count,
                    limit: maxRequests
                };
            } catch (error) {
                console.error('Redis error in checkWalletRateLimit:', error.message);
                // Fallback to in-memory
                return this._checkRateLimitInMemory('walletLimits', walletAddress.toLowerCase(), maxRequests, windowSeconds);
            }
        } else {
            return this._checkRateLimitInMemory('walletLimits', walletAddress.toLowerCase(), maxRequests, windowSeconds);
        }
    }

    /**
     * Check IP rate limit
     * Prevents single IP from requesting too many signatures
     */
    async checkIPRateLimit(ip, maxRequests = 10, windowSeconds = 300) {
        const key = `ratelimit:ip:${ip}`;

        if (this.useRedis) {
            try {
                const count = await this.redis.incr(key);

                if (count === 1) {
                    await this.redis.expire(key, windowSeconds);
                }

                if (count > maxRequests) {
                    const ttl = await this.redis.ttl(key);
                    return {
                        allowed: false,
                        count: count,
                        limit: maxRequests,
                        resetIn: ttl
                    };
                }

                return {
                    allowed: true,
                    count: count,
                    limit: maxRequests
                };
            } catch (error) {
                console.error('Redis error in checkIPRateLimit:', error.message);
                return this._checkRateLimitInMemory('ipLimits', ip, maxRequests, windowSeconds);
            }
        } else {
            return this._checkRateLimitInMemory('ipLimits', ip, maxRequests, windowSeconds);
        }
    }

    _checkRateLimitInMemory(storeName, key, maxRequests, windowSeconds) {
        const now = Date.now();
        const store = this.inMemoryStore[storeName];

        if (!store.has(key)) {
            store.set(key, {
                count: 1,
                resetAt: now + windowSeconds * 1000
            });
            return { allowed: true, count: 1, limit: maxRequests };
        }

        const data = store.get(key);

        if (now > data.resetAt) {
            store.set(key, {
                count: 1,
                resetAt: now + windowSeconds * 1000
            });
            return { allowed: true, count: 1, limit: maxRequests };
        }

        data.count++;

        if (data.count > maxRequests) {
            return {
                allowed: false,
                count: data.count,
                limit: maxRequests,
                resetIn: Math.ceil((data.resetAt - now) / 1000)
            };
        }

        return { allowed: true, count: data.count, limit: maxRequests };
    }

    /**
     * Validate wallet (check balance, transaction count, etc.)
     */
    async validateWallet(walletAddress, options = {}) {
        const {
            minBalance = '0.001',      // Minimum ETH balance (for gas)
            minTxCount = 0,            // Minimum transaction count (0 = no check)
            checkContractCode = false  // Reject contract addresses
        } = options;

        try {
            // Check if address is valid
            if (!ethers.isAddress(walletAddress)) {
                return {
                    valid: false,
                    reason: 'Invalid address format'
                };
            }

            // Check if it's a contract (optional)
            if (checkContractCode) {
                const code = await this.provider.getCode(walletAddress);
                if (code !== '0x') {
                    return {
                        valid: false,
                        reason: 'Contract addresses not allowed'
                    };
                }
            }

            // Check balance
            const balance = await this.provider.getBalance(walletAddress);
            const minBalanceWei = ethers.parseEther(minBalance);

            if (balance < minBalanceWei) {
                return {
                    valid: false,
                    reason: `Insufficient balance for gas (minimum ${minBalance} ETH required)`,
                    balance: ethers.formatEther(balance)
                };
            }

            // Check transaction count (wallet age/activity)
            if (minTxCount > 0) {
                const txCount = await this.provider.getTransactionCount(walletAddress);

                if (txCount < minTxCount) {
                    console.log(`⚠️  Suspicious wallet (low activity): ${walletAddress} has ${txCount} transactions`);
                    // You can decide to reject or just flag
                    // For now, we'll allow but log
                }
            }

            return {
                valid: true,
                balance: ethers.formatEther(balance)
            };

        } catch (error) {
            console.error('Error validating wallet:', error.message);
            return {
                valid: false,
                reason: 'Error checking wallet status',
                error: error.message
            };
        }
    }

    /**
     * Log mint request for analytics/monitoring
     */
    async logMintRequest(data) {
        const logData = {
            ...data,
            timestamp: Date.now(),
            date: new Date().toISOString()
        };

        if (this.useRedis) {
            try {
                await this.redis.lpush('mint_requests_log', JSON.stringify(logData));
                // Keep only last 10000 entries
                await this.redis.ltrim('mint_requests_log', 0, 9999);
            } catch (error) {
                console.error('Error logging to Redis:', error.message);
            }
        }

        // Also log to console
        console.log('📊 Mint request:', {
            wallet: data.walletAddress,
            amount: data.amount,
            stage: data.stageId,
            ip: data.ip
        });
    }

    /**
     * Check if wallet is blacklisted
     */
    async isBlacklisted(walletAddress) {
        if (!this.useRedis) return false;

        try {
            const isBlacklisted = await this.redis.sismember('blacklist:wallets', walletAddress.toLowerCase());
            return isBlacklisted === 1;
        } catch (error) {
            console.error('Error checking blacklist:', error.message);
            return false;
        }
    }

    /**
     * Add wallet to blacklist
     */
    async addToBlacklist(walletAddress, reason = 'Manual') {
        if (!this.useRedis) {
            console.warn('Cannot blacklist without Redis');
            return false;
        }

        try {
            await this.redis.sadd('blacklist:wallets', walletAddress.toLowerCase());
            await this.redis.hset('blacklist:reasons', walletAddress.toLowerCase(), reason);
            console.log(`🚫 Blacklisted wallet: ${walletAddress} (${reason})`);
            return true;
        } catch (error) {
            console.error('Error adding to blacklist:', error.message);
            return false;
        }
    }

    /**
     * Clean up expired in-memory data
     */
    cleanupInMemoryStore() {
        const now = Date.now();

        // Clean wallet limits
        for (const [key, data] of this.inMemoryStore.walletLimits.entries()) {
            if (now > data.resetAt) {
                this.inMemoryStore.walletLimits.delete(key);
            }
        }

        // Clean IP limits
        for (const [key, data] of this.inMemoryStore.ipLimits.entries()) {
            if (now > data.resetAt) {
                this.inMemoryStore.ipLimits.delete(key);
            }
        }
    }
}