import { cleanOldAddress } from '~/content/redirect-values';

import { isWordPressPath } from './fixed-addresses';

const LONGEST_ADDRESS = 300;
const MOST_IN_A_MINUTE = 60;
const MINUTE_MS = 60_000;
const ATTACK_NAMES =
    /\/(?:\.|cgi-bin|phpmyadmin|pma|vendor|wordpress|wp|wp-[^/]*)(?:\/|$)|\.(?:asp|aspx|bak|cgi|env|git|jsp|php|sql)(?:\/|$)/;

function decodePath(path: string): string | null {
    try {
        return decodeURIComponent(path);
    } catch {
        return null;
    }
}

export function addressToRemember(pathname: string): string | null {
    const decoded = decodePath(pathname);
    if (decoded === null || decoded.includes('@')) {
        return null;
    }
    const path = cleanOldAddress(decoded);
    return isWordPressPath(path) || ATTACK_NAMES.test(path)
        ? null
        : path.slice(0, LONGEST_ADDRESS);
}

export function rememberUnknown(
    send: (address: string) => Promise<unknown>,
): (pathname: string) => Promise<void> {
    let startedAt = Number.NEGATIVE_INFINITY;
    let seen = new Set<string>();

    return async (pathname) => {
        const address = addressToRemember(pathname);
        if (address === null) {
            return;
        }
        if (Date.now() - startedAt >= MINUTE_MS) {
            startedAt = Date.now();
            seen = new Set();
        }
        if (!seen.has(address) && seen.size >= MOST_IN_A_MINUTE) {
            return;
        }
        seen.add(address);
        try {
            await send(address);
        } catch (error) {
            console.error(
                `An unknown address was not kept: ${error instanceof Error ? error.name : 'unknown'}`,
            );
        }
    };
}
