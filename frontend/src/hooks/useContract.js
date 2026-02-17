import { useState, useEffect } from 'react';
import { ethers } from 'ethers';

const CONTRACT_ADDRESS = import.meta.env.VITE_CONTRACT_ADDRESS;
const CHAIN_ID = parseInt(import.meta.env.VITE_CHAIN_ID);

// Minimal ABI - only functions we need
const CONTRACT_ABI = [
    "function mintWithPermission(uint256 stageId, uint256 amount, uint256 nonce, uint256 expirationTime, bytes signature) payable",
    "function mint(uint256 stageId, uint256 amount) payable",
    "function mintStages(uint256) view returns (string name, uint256 price, uint256 maxSupply, uint256 maxPerWallet, uint256 minted, bool isActive, bool requiresAllowlist, bool isGTD, uint256 startTime, uint256 endTime)",
    "function getUserMintAllowance(uint256 stageId, address user) view returns (uint256 maxAllowed, uint256 alreadyMinted, uint256 canStillMint, bool isAllowlisted)",
    "function _totalMinted() view returns (uint256)",
    "function maxTotalSupply() view returns (uint256)"
];

export function useContract() {
    const [provider, setProvider] = useState(null);
    const [signer, setSigner] = useState(null);
    const [contract, setContract] = useState(null);
    const [address, setAddress] = useState(null);
    const [chainId, setChainId] = useState(null);
    const [isConnected, setIsConnected] = useState(false);
    const [isCorrectNetwork, setIsCorrectNetwork] = useState(false);

    // Initialize provider
    useEffect(() => {
        if (window.ethereum) {
            const web3Provider = new ethers.BrowserProvider(window.ethereum);
            setProvider(web3Provider);
            
            // Check if already connected
            window.ethereum.request({ method: 'eth_accounts' })
                .then(accounts => {
                    if (accounts.length > 0) {
                        setAddress(accounts[0]);
                        setIsConnected(true);
                        initializeSigner(web3Provider);
                    }
                });
            
            // Listen for account changes
            window.ethereum.on('accountsChanged', (accounts) => {
                if (accounts.length > 0) {
                    setAddress(accounts[0]);
                    setIsConnected(true);
                    initializeSigner(web3Provider);
                } else {
                    setAddress(null);
                    setIsConnected(false);
                    setSigner(null);
                    setContract(null);
                }
            });
            
            // Listen for chain changes
            window.ethereum.on('chainChanged', () => {
                window.location.reload();
            });
        }
    }, []);

    // Initialize signer and contract
    const initializeSigner = async (web3Provider) => {
        const web3Signer = await web3Provider.getSigner();
        setSigner(web3Signer);
        
        const nftContract = new ethers.Contract(
            CONTRACT_ADDRESS,
            CONTRACT_ABI,
            web3Signer
        );
        setContract(nftContract);
        
        const network = await web3Provider.getNetwork();
        setChainId(Number(network.chainId));
        setIsCorrectNetwork(Number(network.chainId) === CHAIN_ID);
    };

    // Connect wallet
    const connectWallet = async () => {
        if (!window.ethereum) {
            alert('Please install MetaMask to use this dApp');
            return;
        }

        try {
            const accounts = await window.ethereum.request({
                method: 'eth_requestAccounts'
            });
            
            setAddress(accounts[0]);
            setIsConnected(true);
            
            await initializeSigner(provider);
            
            return accounts[0];
        } catch (error) {
            console.error('Error connecting wallet:', error);
            throw error;
        }
    };

    // Switch to correct network
    const switchNetwork = async () => {
        try {
            await window.ethereum.request({
                method: 'wallet_switchEthereumChain',
                params: [{ chainId: ethers.toQuantity(CHAIN_ID) }],
            });
        } catch (error) {
            if (error.code === 4902) {
                alert('Please add this network to your wallet manually');
            }
            throw error;
        }
    };

    // Mint with permission (backend signature)
    const mintWithPermission = async (stageId, amount, nonce, expirationTime, signature, price) => {
        if (!contract) throw new Error('Contract not initialized');
        if (!isCorrectNetwork) throw new Error('Wrong network');

        const tx = await contract.mintWithPermission(
            stageId,
            amount,
            nonce,
            expirationTime,
            signature,
            {
                value: ethers.parseEther(price)
            }
        );

        return await tx.wait();
    };

    // Mint without permission (for stages that don't require signatures)
    const mint = async (stageId, amount, price) => {
        if (!contract) throw new Error('Contract not initialized');
        if (!isCorrectNetwork) throw new Error('Wrong network');

        const tx = await contract.mint(
            stageId,
            amount,
            {
                value: ethers.parseEther(price)
            }
        );

        return await tx.wait();
    };

    return {
        provider,
        signer,
        contract,
        address,
        chainId,
        isConnected,
        isCorrectNetwork,
        connectWallet,
        switchNetwork,
        mintWithPermission,
        mint
    };
}