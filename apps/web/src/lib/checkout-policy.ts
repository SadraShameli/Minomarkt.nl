import { ConsentKind } from '@minomarkt/shared/values/people';

import {
    isAllowed,
    readConsent,
    runsUntilRefused,
} from '~/features/consent/choice';
import { isPrivateAddress } from '~/features/measuring/private-address';
import { folders, routes } from '~/lib/routes';

export const NONCE_HEADER = 'x-nonce';
export const POLICY_HEADER = 'Content-Security-Policy';

const MOLLIE = 'https://js.mollie.com';
export const TAG_MANAGER = 'https://*.googletagmanager.com';
export const CLARITY = 'https://*.clarity.ms';
export const AD_SCRIPTS = [
    'https://www.googleadservices.com',
    'https://googleads.g.doubleclick.net',
    'https://www.google.com',
] as const;
export const AD_FRAME = 'https://td.doubleclick.net';
const EVAL_OF_REACT = "'unsafe-eval'";

export const ONLY_OWN_CODE = [
    ['worker-src', "'self'", 'blob:'],
    ['object-src', "'none'"],
    ['base-uri', "'self'"],
] as const;

export function writePolicy(rules: readonly (readonly string[])[]): string {
    return rules.map((rule) => rule.join(' ')).join('; ');
}

export function isCheckout(path: string): boolean {
    return (
        path === folders.checkout ||
        path === routes.checkout.index ||
        path.startsWith(`${folders.orderPay}/`)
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
    return writePolicy([
        [
            'script-src',
            "'self'",
            `'nonce-${nonce}'`,
            MOLLIE,
            ...scripts,
            ...(isDevelopment ? [EVAL_OF_REACT] : []),
        ],
        ['frame-src', "'self'", MOLLIE, ...frames],
        ...ONLY_OWN_CODE,
    ]);
}
