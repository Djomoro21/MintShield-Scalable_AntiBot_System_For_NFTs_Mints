# AegisMint: The Ultimate NFT Launchpad Foundation

AegisMint is a full-stack, production-ready NFT minting system designed with security and scalability in mind. It provides a robust architecture for launching NFT collections with advanced bot protection and flexible minting schedules.

## 🏗 Project Structure

This repository is organized into three main components:

- **[`/nft-contract`](./nft-contract)**: Foundry-based smart contracts featuring EIP-712 security, multi-stage minting, and "Diamond Hands" tracking.
- **[`/backend`](./backend)**: Node.js Express server providing the signature service, CAPTCHA validation, and rate-limiting.
- **[`/frontend`](./frontend)**: React-based dashboard for users to connect wallets, pass bot checks, and mint NFTs.

## 🚀 Getting Started

### 1. Smart Contracts
```bash
cd nft-contract
forge build
forge test
```

### 2. Backend Signature Service
```bash
cd backend
npm install
npm run dev
```
*Requires a `.env` file with `PRIVATE_KEY` for signing and `REDIS_URL` for rate limiting.*

### 3. Frontend Dashboard
```bash
cd frontend
npm install
npm run dev
```

## 🛡 Security Overview

AegisMint solves the problem of bot-dominated public mints by requiring a **cryptographic permission** from the backend for every mint. This allows the system to:
- Verify humans via CAPTCHA.
- Limit minting rates by IP or wallet.
- Prevent front-running by binding signatures to specific wallet addresses.

## 💎 Diamond Hands Logic

The system includes a unique loyalty feature: **Diamond Hands**. The contract tracks wallets that have never sold their minted tokens on secondary marketplaces. This metadata can be used to reward long-term supporters with future airdrops or exclusive access.

---

Built for the next generation of Web3 communities.
