# AegisMint Backend Signature Service

A Node.js Express server providing secure, EIP-712 signed permissions for NFT minting.

## 🚀 Getting Started

1. **Install Dependencies**
   ```bash
   npm install
   ```

2. **Configure Environment**
   Create a `.env` file:
   ```env
   PRIVATE_KEY=your_backend_signer_private_key
   RPC_URL=your_rpc_url
   REDIS_URL=redis://localhost:6379
   PORT=3000
   ```

3. **Run Server**
   ```bash
   npm start
   # or for development
   npm run dev
   ```

## 🛡 Security Features

- **EIP-712 Signing**: Uses typed data signing to ensure intentions are clear and tamper-proof.
- **Rate Limiting**: Integrated Redis-based rate limiting to prevent spam attacks.
- **Bot Deterrence**: Service logic for integrating CAPTCHAs or other human-verification tools.
- **Helmet & Security Headers**: Hardened API with standard security practices.

## 📡 API Endpoints

### `POST /api/mint-permission`
Request a signed permission to mint.
- **Body**: `{ minterAddress, stageId, amount }`
- **Returns**: `{ nonce, expirationTime, signature }`
