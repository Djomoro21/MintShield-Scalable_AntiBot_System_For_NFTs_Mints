import { useState, useEffect } from 'react';
import { useContract } from './hooks/useContract';
import WalletConnect from './components/WalletConnect';
import MintSection from './components/MintSection';
import './index.css';

function App() {
    const contract = useContract();
    const [showMint, setShowMint] = useState(false);

    useEffect(() => {
        // Show mint section when wallet is connected and on correct network
        setShowMint(contract.isConnected && contract.isCorrectNetwork);
    }, [contract.isConnected, contract.isCorrectNetwork]);

    return (
        <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100">
            {/* Header */}
            <header className="bg-white shadow-sm">
                <div className="max-w-4xl mx-auto px-4 py-6">
                    <h1 className="text-3xl font-bold text-gray-900">NFT Mint</h1>
                    <p className="text-gray-600 mt-1">Mint your exclusive NFTs</p>
                </div>
            </header>

            {/* Main Content */}
            <main className="max-w-4xl mx-auto px-4 py-8">
                <div className="space-y-6">
                    {/* Wallet Connection Section */}
                    <WalletConnect
                        address={contract.address}
                        isConnected={contract.isConnected}
                        isCorrectNetwork={contract.isCorrectNetwork}
                        onConnect={contract.connectWallet}
                        onSwitchNetwork={contract.switchNetwork}
                    />

                    {/* Mint Section - Only show when connected */}
                    {showMint && (
                        <div className="bg-white rounded-lg shadow-lg p-6">
                            <h2 className="text-2xl font-bold mb-6">Mint NFTs</h2>
                            <MintSection
                                contract={contract}
                                address={contract.address}
                            />
                        </div>
                    )}

                    {/* Info Section */}
                    {!showMint && (
                        <div className="bg-white rounded-lg shadow-lg p-8">
                            <div className="text-center">
                                <svg className="w-20 h-20 text-primary-500 mx-auto mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 21a4 4 0 01-4-4V5a2 2 0 012-2h4a2 2 0 012 2v12a4 4 0 01-4 4zm0 0h12a2 2 0 002-2v-4a2 2 0 00-2-2h-2.343M11 7.343l1.657-1.657a2 2 0 012.828 0l2.829 2.829a2 2 0 010 2.828l-8.486 8.485M7 17h.01" />
                                </svg>
                                <h3 className="text-2xl font-bold text-gray-800 mb-2">Welcome to NFT Mint</h3>
                                <p className="text-gray-600 mb-6">
                                    Connect your wallet to start minting exclusive NFTs
                                </p>
                                
                                <div className="grid md:grid-cols-3 gap-6 mt-8">
                                    <div className="text-center p-4">
                                        <div className="w-12 h-12 bg-primary-100 rounded-full flex items-center justify-center mx-auto mb-3">
                                            <svg className="w-6 h-6 text-primary-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                                            </svg>
                                        </div>
                                        <h4 className="font-semibold text-gray-800">Secure</h4>
                                        <p className="text-sm text-gray-600 mt-1">Advanced bot protection with CAPTCHA verification</p>
                                    </div>
                                    
                                    <div className="text-center p-4">
                                        <div className="w-12 h-12 bg-primary-100 rounded-full flex items-center justify-center mx-auto mb-3">
                                            <svg className="w-6 h-6 text-primary-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
                                            </svg>
                                        </div>
                                        <h4 className="font-semibold text-gray-800">Fast</h4>
                                        <p className="text-sm text-gray-600 mt-1">Quick and efficient minting process</p>
                                    </div>
                                    
                                    <div className="text-center p-4">
                                        <div className="w-12 h-12 bg-primary-100 rounded-full flex items-center justify-center mx-auto mb-3">
                                            <svg className="w-6 h-6 text-primary-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
                                            </svg>
                                        </div>
                                        <h4 className="font-semibold text-gray-800">Fair</h4>
                                        <p className="text-sm text-gray-600 mt-1">Rate limiting ensures fair access for everyone</p>
                                    </div>
                                </div>
                            </div>
                        </div>
                    )}
                </div>
            </main>

            {/* Footer */}
            <footer className="max-w-4xl mx-auto px-4 py-8 text-center text-gray-600 text-sm">
                <p>© 2024 NFT Mint. All rights reserved.</p>
            </footer>
        </div>
    );
}

export default App;