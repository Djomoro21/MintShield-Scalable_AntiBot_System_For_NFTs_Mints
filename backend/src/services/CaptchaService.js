import axios from 'axios';

export class CaptchaService {
    constructor(config) {
        this.provider = config.provider || 'turnstile'; // 'turnstile' or 'recaptcha'
        this.secretKey = config.secretKey;
        
        if (!this.secretKey || this.secretKey === 'your_turnstile_secret_key_here') {
            console.warn('⚠️  CAPTCHA not configured - bot protection disabled!');
            this.enabled = false;
        } else {
            this.enabled = true;
            console.log(`✅ CAPTCHA service initialized (${this.provider})`);
        }
    }
    
    /**
     * Verify Cloudflare Turnstile token
     */
    async verifyTurnstile(token, userIP) {
        try {
            const response = await axios.post(
                'https://challenges.cloudflare.com/turnstile/v0/siteverify',
                {
                    secret: this.secretKey,
                    response: token,
                    remoteip: userIP
                },
                {
                    headers: {
                        'Content-Type': 'application/json'
                    }
                }
            );
            
            const result = response.data;
            
            if (!result.success) {
                console.log('❌ Turnstile verification failed:', result['error-codes']);
            }
            
            return {
                success: result.success,
                challengeTs: result.challenge_ts,
                hostname: result.hostname,
                errorCodes: result['error-codes'],
                action: result.action
            };
        } catch (error) {
            console.error('Turnstile API error:', error.message);
            return {
                success: false,
                error: error.message
            };
        }
    }
    
    /**
     * Verify Google reCAPTCHA v3 token
     */
    async verifyRecaptcha(token, userIP) {
        try {
            const response = await axios.post(
                'https://www.google.com/recaptcha/api/siteverify',
                null,
                {
                    params: {
                        secret: this.secretKey,
                        response: token,
                        remoteip: userIP
                    }
                }
            );
            
            const result = response.data;
            
            if (!result.success) {
                console.log('❌ reCAPTCHA verification failed:', result['error-codes']);
            } else if (result.score < 0.5) {
                console.log(`⚠️  Low reCAPTCHA score: ${result.score} for IP ${userIP}`);
            }
            
            return {
                success: result.success,
                score: result.score,
                action: result.action,
                challengeTs: result.challenge_ts,
                hostname: result.hostname,
                errorCodes: result['error-codes']
            };
        } catch (error) {
            console.error('reCAPTCHA API error:', error.message);
            return {
                success: false,
                error: error.message
            };
        }
    }
    
    /**
     * Verify CAPTCHA token (automatically uses configured provider)
     */
    async verify(token, userIP) {
        if (!this.enabled) {
            console.warn('⚠️  CAPTCHA disabled - skipping verification');
            return {
                success: true,
                bypassed: true,
                reason: 'CAPTCHA not configured'
            };
        }
        
        if (!token) {
            return {
                success: false,
                error: 'No CAPTCHA token provided'
            };
        }
        
        if (this.provider === 'turnstile') {
            return await this.verifyTurnstile(token, userIP);
        } else if (this.provider === 'recaptcha') {
            const result = await this.verifyRecaptcha(token, userIP);
            
            // For reCAPTCHA v3, also check score
            if (result.success && result.score < 0.5) {
                return {
                    success: false,
                    error: 'Low CAPTCHA score - suspicious activity detected',
                    score: result.score
                };
            }
            
            return result;
        } else {
            throw new Error(`Unknown CAPTCHA provider: ${this.provider}`);
        }
    }
    
    /**
     * Check if CAPTCHA is enabled
     */
    isEnabled() {
        return this.enabled;
    }
}