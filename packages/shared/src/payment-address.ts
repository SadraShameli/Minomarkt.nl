import { z } from 'zod';

import { readMode, ShopMode } from './mode.ts';

const HTTPS = 'https:';
const HTTP = 'http:';
const LOCALHOST = 'localhost';
const LOCAL_SUFFIX = /\.(?:localhost|local|internal)$/;
const ABSOLUTE = /^https?:\/\/[^/?#@\\\s]+(?:[/?#]|$)/i;
const UNSAFE = /[\s\\\p{Cc}]/u;

export function paymentAddress(address: string | null): string | null {
    if (!address || UNSAFE.test(address) || !ABSOLUTE.test(address)) {
        return null;
    }
    const parsed = z.url().safeParse(address);
    if (!parsed.success) {
        return null;
    }
    const url = new URL(parsed.data);
    if (url.username || url.password) {
        return null;
    }
    if (url.hostname === LOCALHOST) {
        return readMode() === ShopMode.Local && url.protocol === HTTP
            ? url.href
            : null;
    }
    return url.protocol === HTTPS &&
        !url.port &&
        z.regexes.domain.test(url.hostname) &&
        !LOCAL_SUFFIX.test(url.hostname)
        ? url.href
        : null;
}
