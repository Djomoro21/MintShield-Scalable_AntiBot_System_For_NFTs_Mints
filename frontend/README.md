# AegisMint Frontend

The React-based dashboard for interacting with the AegisMint smart contracts.

## 🚀 Getting Started

1. **Install Dependencies**
   ```bash
   npm install
   ```

2. **Configure Environment**
   Create a `.env` file based on the local setup:
   ```env
   VITE_CONTRACT_ADDRESS=0x...
   VITE_BACKEND_URL=http://localhost:3000
   ```

3. **Run Development Server**
   ```bash
   npm run dev
   ```

## 🛠 Features

- **Wallet Connection**: Integrated with Ethers/Multi-wallet support.
- **Bot Check Integration**: Flow for passing backend validation before minting.
- **Stage Visibility**: Real-time display of active minting stages and progress.
- **Account Protection**: Only allows minting to the connected wallet address.

## 🎨 Design

Built with TailwindCSS for a sleek, modern, and responsive UI.
