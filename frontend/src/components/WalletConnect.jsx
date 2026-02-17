import { useEffect, useState } from 'react';

export default function WalletConnect({ address, isConnected, isCorrectNetwork, onConnect, onSwitchNetwork }) {
    const [isMetaMaskInstalled, setIsMetaMaskInstalled] = useState(false);

    useEffect(() => {
        setIsMetaMaskInstalled(typeof window.ethereum !== 'undefined');
    }, []);

    const formatAddress = (addr) => {
        if (!addr) return '';
        return `${addr.substring(0, 6)}...${addr.substring(addr.length - 4)}`;
    };

    if (!isMetaMaskInstalled) {
        return (
            <div className="bg-red-50 border border-red-200 rounded-lg p-4">
                <h3 className="text-red-800 font-semibold mb-2">MetaMask Not Detected</h3>
                <p className="text-red-600 text-sm mb-3">
                    You need MetaMask to mint NFTs. Please install it to continue.
                </p>
                <a
                    href="https://metamask.io/download/"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-block bg-red-600 text-white px-4 py-2 rounded-lg hover:bg-red-700 transition text-sm font-medium"
                >
                    Install MetaMask
                </a>
            </div>
        );
    }

    if (!isConnected) {
        return (
            <div className="bg-gradient-to-r from-primary-500 to-primary-600 rounded-lg p-6 text-white">
                <h3 className="text-xl font-bold mb-2">Connect Your Wallet</h3>
                <p className="text-primary-100 mb-4">
                    Connect your wallet to start minting NFTs
                </p>
                <button
                    onClick={onConnect}
                    className="bg-white text-primary-600 px-6 py-3 rounded-lg font-semibold hover:bg-primary-50 transition w-full sm:w-auto"
                >
                    Connect Wallet
                </button>
            </div>
        );
    }

    if (!isCorrectNetwork) {
        return (
            <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
                <h3 className="text-yellow-800 font-semibold mb-2">Wrong Network</h3>
                <p className="text-yellow-600 text-sm mb-3">
                    Please switch to the correct network to continue.
                </p>
                <button
                    onClick={onSwitchNetwork}
                    className="bg-yellow-600 text-white px-4 py-2 rounded-lg hover:bg-yellow-700 transition text-sm font-medium"
                >
                    Switch Network
                </button>
            </div>
        );
    }

    return (
        <div className="bg-green-50 border border-green-200 rounded-lg p-4 flex items-center justify-between">
            <div className="flex items-center space-x-3">
                <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></div>
                <div>
                    <p className="text-sm text-green-600 font-medium">Connected</p>
                    <p className="text-green-800 font-mono text-sm">{formatAddress(address)}</p>
                </div>
            </div>
            <div className="text-green-600">
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                </svg>
            </div>
        </div>
    );
}