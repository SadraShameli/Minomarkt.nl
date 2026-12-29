import {
    AD_FRAME,
    AD_SCRIPTS,
    CLARITY,
    ONLY_OWN_CODE,
    TAG_MANAGER,
    writePolicy,
} from './checkout-policy';

const TURNSTILE = 'https://challenges.cloudflare.com';
const WEB_ANALYTICS = 'https://static.cloudflareinsights.com';
const GOOGLE = 'https://*.google.com';
const MAP_SCRIPTS = [
    'https://*.googleapis.com',
    'https://*.gstatic.com',
    'https://*.ggpht.com',
    'https://*.googleusercontent.com',
    'blob:',
] as const;

export const SITE_POLICY = writePolicy([
    [
        'script-src',
        "'self'",
        "'unsafe-inline'",
        "'unsafe-eval'",
        TAG_MANAGER,
        CLARITY,
        ...AD_SCRIPTS,
        GOOGLE,
        ...MAP_SCRIPTS,
        TURNSTILE,
        WEB_ANALYTICS,
    ],
    ['script-src-attr', "'none'"],
    ['frame-src', "'self'", TAG_MANAGER, AD_FRAME, GOOGLE, TURNSTILE],
    ...ONLY_OWN_CODE,
]);
