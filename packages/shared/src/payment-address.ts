import { readMode, ShopMode } from './mode.ts';

const HTTPS = 'https:';
const HTTP = 'http:';
const LOCALHOST = 'localhost';
const ABSOLUTE = /^https?:\/\/[^/\\\s]/i;

export function paymentAddress(address: string | null): string | null {
    if (!address || !ABSOLUTE.test(address) || !URL.canParse(address)) {
        return null;
    }
    const url = new URL(address);
    if (url.username || url.password || address.includes('\\')) {
        return null;
    }
    if (url.hostname === LOCALHOST) {
        return readMode() === ShopMode.Local && url.protocol === HTTP
            ? url.href
            : null;
    }
    return url.protocol === HTTPS && !url.port ? url.href : null;
}
