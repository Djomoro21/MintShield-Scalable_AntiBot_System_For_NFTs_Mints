import { useState, useEffect } from 'react';
import { requestSignature, getMintStages } from '../utils/api';

const TURNSTILE_SITE_KEY = import.meta.env.VITE_TURNSTILE_SITE_KEY;
const RECAPTCHA_SITE_KEY = import.meta.env.VITE_RECAPTCHA_SITE_KEY;
const USE_TURNSTILE = !!TURNSTILE_SITE_KEY;

export default function MintSection({ contract, address }) {
    const [stages, setStages] = useState([]);
    const [selectedStage, setSelectedStage] = useState(null);
    const [amount, setAmount] = useState(1);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const [success, setSuccess] = useState('');
    const [txHash, setTxHash] = useState('');
    const [captchaLoaded, setCaptchaLoaded] = useState(false);

    // Load CAPTCHA script
    useEffect(() => {
        if (USE_TURNSTILE && TURNSTILE_SITE_KEY !== 'your_turnstile_site_key_here') {
            const script = document.createElement('script');
            script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js';
            script.async = true;
            script.defer = true;
            script.onload = () => setCaptchaLoaded(true);
            document.head.appendChild(script);
        } else if (!USE_TURNSTILE && RECAPTCHA_SITE_KEY && RECAPTCHA_SITE_KEY !== 'your_recaptcha_site_key_here') {
            const script = document.createElement('script');
            script.src = `https://www.google.com/recaptcha/api.js?render=${RECAPTCHA_SITE_KEY}`;
            script.async = true;
            script.defer = true;
            script.onload = () => setCaptchaLoaded(true);
            document.head.appendChild(script);
        } else {
            setCaptchaLoaded(true); // No CAPTCHA configured
        }
    }, []);

    // Load stages
    useEffect(() => {
        loadStages();
    }, []);

    const loadStages = async () => {
        try {
            const stagesData = await getMintStages();
            const activeStages = stagesData.filter(s => s.isActive);
            setStages(activeStages);
            
            if (activeStages.length > 0) {
                setSelectedStage(activeStages[0]);
            }
        } catch (err) {
            console.error('Error loading stages:', err);
            setError('Failed to load mint stages');
        }
    };

    // Get CAPTCHA token
    const getCaptchaToken = async () => {
        if (USE_TURNSTILE && window.turnstile && TURNSTILE_SITE_KEY !== 'your_turnstile_site_key_here') {
            return new Promise((resolve, reject) => {
                window.turnstile.render('#turnstile-widget', {
                    sitekey: TURNSTILE_SITE_KEY,
                    callback: (token) => resolve(token),
                    'error-callback': () => reject(new Error('Turnstile verification failed'))
                });
            });
        } else if (!USE_TURNSTILE && window.grecaptcha && RECAPTCHA_SITE_KEY && RECAPTCHA_SITE_KEY !== 'your_recaptcha_site_key_here') {
            return await window.grecaptcha.execute(RECAPTCHA_SITE_KEY, { action: 'mint' });
        } else {
            console.warn('CAPTCHA not configured');
            return 'no-captcha-configured';
        }
    };

    const handleMint = async () => {
        if (!selectedStage) {
            setError('Please select a mint stage');
            return;
        }

        if (amount < 1 || amount > selectedStage.maxPerWallet) {
            setError(`Amount must be between 1 and ${selectedStage.maxPerWallet}`);
            return;
        }

        setLoading(true);
        setError('');
        setSuccess('');
        setTxHash('');

        try {
            // Step 1: Get CAPTCHA token
            const captchaToken = await getCaptchaToken();

            // Step 2: Request signature from backend
            const signatureResponse = await requestSignature({
                walletAddress: address,
                stageId: parseInt(selectedStage.id),
                amount: amount,
                captchaToken: captchaToken
            });

            const { nonce, expirationTime, signature } = signatureResponse.data;

            // Step 3: Calculate total price
            const totalPrice = (parseFloat(selectedStage.price) * amount).toString();

            // Step 4: Call contract
            const receipt = await contract.mintWithPermission(
                parseInt(selectedStage.id),
                amount,
                nonce,
                expirationTime,
                signature,
                totalPrice
            );

            setSuccess(`Successfully minted ${amount} NFT${amount > 1 ? 's' : ''}!`);
            setTxHash(receipt.hash);
            
            // Reload stages to update counts
            await loadStages();
            
        } catch (err) {
            console.error('Mint error:', err);
            
            if (err.message.includes('user rejected')) {
                setError('Transaction rejected');
            } else if (err.message.includes('insufficient funds')) {
                setError('Insufficient funds for transaction');
            } else {
                setError(err.message || 'Minting failed. Please try again.');
            }
        } finally {
            setLoading(false);
        }
    };

    if (stages.length === 0) {
        return (
            <div className="bg-gray-50 rounded-lg p-8 text-center">
                <svg className="w-16 h-16 text-gray-400 mx-auto mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20 13V6a2 2 0 00-2-2H6a2 2 0 00-2 2v7m16 0v5a2 2 0 01-2 2H6a2 2 0 01-2-2v-5m16 0h-2.586a1 1 0 00-.707.293l-2.414 2.414a1 1 0 01-.707.293h-3.172a1 1 0 01-.707-.293l-2.414-2.414A1 1 0 006.586 13H4" />
                </svg>
                <h3 className="text-xl font-semibold text-gray-700 mb-2">No Active Mint Stages</h3>
                <p className="text-gray-500">Check back soon!</p>
            </div>
        );
    }

    return (
        <div className="space-y-6">
            {/* Stage Selector */}
            <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                    Select Mint Stage
                </label>
                <div className="grid gap-3">
                    {stages.map((stage) => (
                        <button
                            key={stage.id}
                            onClick={() => setSelectedStage(stage)}
                            className={`p-4 rounded-lg border-2 transition text-left ${
                                selectedStage?.id === stage.id
                                    ? 'border-primary-500 bg-primary-50'
                                    : 'border-gray-200 hover:border-primary-300'
                            }`}
                        >
                            <div className="flex justify-between items-start mb-2">
                                <h3 className="font-semibold text-lg">{stage.name}</h3>
                                <span className="text-primary-600 font-bold">{stage.price} ETH</span>
                            </div>
                            <div className="flex justify-between text-sm text-gray-600">
                                <span>{stage.minted} / {stage.maxSupply} minted</span>
                                <span className="text-green-600">{stage.remaining} remaining</span>
                            </div>
                        </button>
                    ))}
                </div>
            </div>

            {/* Amount Selector */}
            {selectedStage && (
                <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                        Amount to Mint (Max: {selectedStage.maxPerWallet})
                    </label>
                    <div className="flex items-center space-x-3">
                        <button
                            onClick={() => setAmount(Math.max(1, amount - 1))}
                            className="w-10 h-10 rounded-lg border-2 border-gray-300 hover:border-primary-500 transition flex items-center justify-center font-bold"
                            disabled={loading}
                        >
                            -
                        </button>
                        <input
                            type="number"
                            min="1"
                            max={selectedStage.maxPerWallet}
                            value={amount}
                            onChange={(e) => setAmount(Math.max(1, Math.min(parseInt(e.target.value) || 1, selectedStage.maxPerWallet)))}
                            className="flex-1 px-4 py-2 border-2 border-gray-300 rounded-lg focus:border-primary-500 focus:outline-none text-center font-semibold"
                            disabled={loading}
                        />
                        <button
                            onClick={() => setAmount(Math.min(selectedStage.maxPerWallet, amount + 1))}
                            className="w-10 h-10 rounded-lg border-2 border-gray-300 hover:border-primary-500 transition flex items-center justify-center font-bold"
                            disabled={loading}
                        >
                            +
                        </button>
                    </div>
                    <p className="mt-2 text-sm text-gray-600">
                        Total: <span className="font-bold text-primary-600">{(parseFloat(selectedStage.price) * amount).toFixed(4)} ETH</span>
                    </p>
                </div>
            )}

            {/* CAPTCHA Widget (Invisible) */}
            <div id="turnstile-widget"></div>

            {/* Error Message */}
            {error && (
                <div className="bg-red-50 border border-red-200 rounded-lg p-4">
                    <p className="text-red-800 text-sm">{error}</p>
                </div>
            )}

            {/* Success Message */}
            {success && (
                <div className="bg-green-50 border border-green-200 rounded-lg p-4">
                    <p className="text-green-800 font-medium mb-2">{success}</p>
                    {txHash && (
                        <a
                            href={`https://etherscan.io/tx/${txHash}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-primary-600 hover:text-primary-700 text-sm underline"
                        >
                            View on Etherscan →
                        </a>
                    )}
                </div>
            )}

            {/* Mint Button */}
            <button
                onClick={handleMint}
                disabled={loading || !selectedStage || !captchaLoaded}
                className="w-full bg-gradient-to-r from-primary-500 to-primary-600 text-white py-4 rounded-lg font-bold text-lg hover:from-primary-600 hover:to-primary-700 transition disabled:opacity-50 disabled:cursor-not-allowed"
            >
                {loading ? (
                    <span className="flex items-center justify-center">
                        <svg className="animate-spin h-5 w-5 mr-3" viewBox="0 0 24 24">
                            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none"></circle>
                            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                        </svg>
                        Minting...
                    </span>
                ) : !captchaLoaded ? (
                    'Loading...'
                ) : (
                    `Mint ${amount} NFT${amount > 1 ? 's' : ''}`
                )}
            </button>
        </div>
    );
}