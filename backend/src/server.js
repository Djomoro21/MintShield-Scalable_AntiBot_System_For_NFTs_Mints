import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import dotenv from 'dotenv';
import rateLimit from 'express-rate-limit';
import Redis from 'ioredis';
import { SignatureService } from './services/SignatureService.js';
import { CaptchaService } from './services/CaptchaService.js';
import { SecurityService } from './services/SecurityService.js';
import { createMintRoutes } from './routes/mint.js';
import { getProvider } from './config/contract.js';
import { logger } from './utils/logger.js';

// Load environment variables
dotenv.config();

// Validate required environment variables
const requiredEnvVars = [
    'BACKEND_PRIVATE_KEY',
    'CONTRACT_ADDRESS',
    'CHAIN_ID',
    'RPC_URL'
];

for (const envVar of requiredEnvVars) {
    if (!process.env[envVar] || process.env[envVar].includes('your_')) {
        logger.error(`Missing or invalid required environment variable: ${envVar}`);
        logger.error(`Please check your .env file`);
        process.exit(1);
    }
}

// Initialize Express app
const app = express();
const PORT = process.env.PORT || 3000;

// Security middleware
app.use(helmet());
app.use(cors({
    origin: process.env.CORS_ORIGIN || '*',
    credentials: true
}));

// Logging
app.use(morgan(process.env.NODE_ENV === 'production' ? 'combined' : 'dev'));

// Body parsing
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Trust proxy (important for rate limiting by IP)
app.set('trust proxy', true);

// IP-based rate limiting
const ipLimiter = rateLimit({
    windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS) || 60000,
    max: parseInt(process.env.RATE_LIMIT_MAX_REQUESTS) || 3,
    message: {
        success: false,
        error: 'Too many requests from this IP, please try again later'
    },
    standardHeaders: true,
    legacyHeaders: false,
});

app.use('/api/mint/signature', ipLimiter);

// Initialize services
let redis = null;

// Try to connect to Redis (optional)
if (process.env.REDIS_URL && !process.env.REDIS_URL.includes('localhost')) {
    try {
        redis = new Redis(process.env.REDIS_URL, {
            maxRetriesPerRequest: 3,
            retryStrategy(times) {
                const delay = Math.min(times * 50, 2000);
                return delay;
            }
        });

        redis.on('connect', () => {
            logger.info('Redis connected');
        });

        redis.on('error', (err) => {
            logger.error('Redis error', { error: err.message });
        });
    } catch (error) {
        logger.warn('Failed to connect to Redis', { error: error.message });
        redis = null;
    }
} else {
    logger.info('Redis not configured - using in-memory storage');
}

// Initialize blockchain provider
const provider = getProvider(process.env.RPC_URL);

// Test provider connection
provider.getBlockNumber()
    .then(blockNumber => {
        logger.info('Connected to blockchain', { blockNumber });
    })
    .catch(error => {
        logger.error('Failed to connect to blockchain', { error: error.message });
        process.exit(1);
    });

// Initialize services
const signatureService = new SignatureService(
    process.env.BACKEND_PRIVATE_KEY,
    process.env.CONTRACT_ADDRESS,
    parseInt(process.env.CHAIN_ID)
);

const captchaService = new CaptchaService({
    provider: process.env.RECAPTCHA_SECRET_KEY ? 'recaptcha' : 'turnstile',
    secretKey: process.env.TURNSTILE_SECRET_KEY || process.env.RECAPTCHA_SECRET_KEY
});

const securityService = new SecurityService(redis, provider);

// Cleanup in-memory store every 5 minutes (if not using Redis)
if (!redis) {
    setInterval(() => {
        securityService.cleanupInMemoryStore();
    }, 5 * 60 * 1000);
}

// Routes
const services = {
    signatureService,
    captchaService,
    securityService,
    provider,
    contractAddress: process.env.CONTRACT_ADDRESS
};

app.use('/api/mint', createMintRoutes(services));

// Health check endpoint
app.get('/health', (req, res) => {
    res.json({
        status: 'ok',
        timestamp: new Date().toISOString(),
        uptime: process.uptime(),
        services: {
            redis: redis ? 'connected' : 'not configured',
            captcha: captchaService.isEnabled() ? 'enabled' : 'disabled',
            blockchain: 'connected'
        }
    });
});

// Root endpoint
app.get('/', (req, res) => {
    res.json({
        name: 'NFT Mint Backend',
        version: '1.0.0',
        endpoints: {
            health: '/health',
            signature: 'POST /api/mint/signature',
            stages: 'GET /api/mint/stages',
            stage: 'GET /api/mint/stage/:stageId',
            user: 'GET /api/mint/user/:address',
            config: 'GET /api/mint/config'
        }
    });
});

// 404 handler
app.use((req, res) => {
    res.status(404).json({
        success: false,
        error: 'Endpoint not found'
    });
});

// Error handler
app.use((err, req, res, next) => {
    console.error('❌ Server error:', err);
    res.status(500).json({
        success: false,
        error: 'Internal server error',
        message: process.env.NODE_ENV === 'development' ? err.message : undefined
    });
});

// Start server
app.listen(PORT, () => {
    logger.info('NFT Mint Backend Server Started', {
        port: PORT,
        env: process.env.NODE_ENV || 'development',
        contract: process.env.CONTRACT_ADDRESS,
        chainId: process.env.CHAIN_ID,
        signer: signatureService.getSignerAddress(),
        captcha: captchaService.isEnabled() ? captchaService.provider : 'disabled',
        redis: redis ? 'enabled' : 'in-memory fallback'
    });

    logger.info(`API available at: http://localhost:${PORT}`);
});

// Graceful shutdown
process.on('SIGTERM', async () => {
    console.log('\n👋 SIGTERM received, shutting down gracefully...');

    if (redis) {
        await redis.quit();
    }

    process.exit(0);
});