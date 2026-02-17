const BACKEND_URL = import.meta.env.VITE_BACKEND_URL || 'http://localhost:3000';

/**
 * Request a signature from the backend
 */
export async function requestSignature({ walletAddress, stageId, amount, captchaToken }) {
    const response = await fetch(`${BACKEND_URL}/api/mint/signature`, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
        },
        body: JSON.stringify({
            walletAddress,
            stageId,
            amount,
            captchaToken
        })
    });
    
    const data = await response.json();
    
    if (!response.ok) {
        throw new Error(data.error || 'Failed to get signature');
    }
    
    return data;
}

/**
 * Get all mint stages
 */
export async function getMintStages() {
    const response = await fetch(`${BACKEND_URL}/api/mint/stages`);
    const data = await response.json();
    
    if (!response.ok) {
        throw new Error(data.error || 'Failed to fetch stages');
    }
    
    return data.data;
}

/**
 * Get specific stage details
 */
export async function getStageDetails(stageId) {
    const response = await fetch(`${BACKEND_URL}/api/mint/stage/${stageId}`);
    const data = await response.json();
    
    if (!response.ok) {
        throw new Error(data.error || 'Failed to fetch stage details');
    }
    
    return data.data;
}

/**
 * Get user's mint allowance
 */
export async function getUserAllowance(address) {
    const response = await fetch(`${BACKEND_URL}/api/mint/user/${address}`);
    const data = await response.json();
    
    if (!response.ok) {
        throw new Error(data.error || 'Failed to fetch user data');
    }
    
    return data.data;
}

/**
 * Get backend configuration
 */
export async function getBackendConfig() {
    const response = await fetch(`${BACKEND_URL}/api/mint/config`);
    const data = await response.json();
    
    if (!response.ok) {
        throw new Error(data.error || 'Failed to fetch config');
    }
    
    return data.data;
}