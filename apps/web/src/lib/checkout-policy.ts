import { ConsentKind } from '@minomarkt/shared/values/people';

import {
    isAllowed,
    readConsent,
    runsUntilRefused,
} from '~/features/consent/choice';
import { isPrivateAddress } from '~/features/measuring/private-address';

export const NONCE_HEADER = 'x-nonce';
export const POLICY_HEADER = 'Content-Security-Policy';

const CHECKOUT = '/afrekenen';
const CHECKOUT_PARENTS = [
    '/afrekenen/order-pay/',
    '/onderdelen/betalen/',
] as const;

const MOLLIE = 'https://js.mollie.com';
const TAG_MANAGER = 'https://*.googletagmanager.com';
const CLARITY = 'https://*.clarity.ms';
const AD_SCRIPTS = [
    'https://www.googleadservices.com',
    'https://googleads.g.doubleclick.net',
    'https://www.google.com',
] as const;
const AD_FRAME = 'https://td.doubleclick.net';
const EVAL_OF_REACT = "'unsafe-eval'";

export function isCheckout(path: string): boolean {
    return (
        path === CHECKOUT ||
        path === `${CHECKOUT}/` ||
        CHECKOUT_PARENTS.some((parent) => path.startsWith(parent))
    );
}

function hostsOfChoice(address: string, cookies: string) {
    if (isPrivateAddress(address)) {
        return { frames: [], scripts: [] };
    }
    const consent = readConsent(cookies);
    const countsVisits = runsUntilRefused(ConsentKind.Statistics, consent);
    const showsAds = isAllowed(ConsentKind.Marketing, consent);
    const tags = countsVisits || showsAds ? [TAG_MANAGER] : [];
    return {
        frames: [...tags, ...(showsAds ? [AD_FRAME] : [])],
        scripts: [
            ...tags,
            ...(countsVisits ? [CLARITY] : []),
            ...(showsAds ? AD_SCRIPTS : []),
        ],
    };
}

export function checkoutPolicy({
    address,
    cookies,
    nonce,
}: {
    readonly address: string;
    readonly cookies: string;
    readonly nonce: string;
}): string {
    const { frames, scripts } = hostsOfChoice(address, cookies);
    const isDevelopment = process.env.NODE_ENV === 'development';
    return [
        [
            'script-src',
            "'self'",
            `'nonce-${nonce}'`,
            MOLLIE,
            ...scripts,
            ...(isDevelopment ? [EVAL_OF_REACT] : []),
        ],
        ['frame-src', "'self'", MOLLIE, ...frames],
        ['worker-src', "'self'", 'blob:'],
        ['object-src', "'none'"],
        ['base-uri', "'self'"],
    ]
        .map((rule) => rule.join(' '))
        .join('; ');
}
