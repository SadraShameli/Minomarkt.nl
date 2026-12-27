import * as z from 'zod/mini';

import { hasPrivateParameter } from '~/features/measuring/private-address';

import { KEY_IN_ADDRESS } from './order-address';

const KEPT_KEY = 'minoOrderKey';

const EntryWithKey = z.looseObject({
    [KEPT_KEY]: z.string().check(z.minLength(1)),
});
const AnyEntry = z.looseObject({});

function readKeptKey(): string | null {
    const entry = EntryWithKey.safeParse(window.history.state);
    return entry.success ? entry.data[KEPT_KEY] : null;
}

function hasCleanAddress(): boolean {
    return !hasPrivateParameter(window.location.href);
}

export function takeKeyOutOfAddress(key: string | null): void {
    if (hasCleanAddress()) {
        return;
    }
    window.history.replaceState(
        key === null ? null : { [KEPT_KEY]: key },
        '',
        window.location.pathname,
    );
}

export function keepKey(key: string | null): void {
    if (key === null || !hasCleanAddress() || readKeptKey() === key) {
        return;
    }
    const entry = AnyEntry.safeParse(window.history.state);
    window.history.replaceState(
        { ...(entry.success ? entry.data : {}), [KEPT_KEY]: key },
        '',
    );
}

export function addressWithKey(): URL {
    const address = new URL(window.location.href);
    const key = readKeptKey();
    if (key !== null && hasCleanAddress()) {
        address.searchParams.set(KEY_IN_ADDRESS, key);
    }
    return address;
}

export function putKeyBack(): void {
    const address = addressWithKey();
    if (address.href !== window.location.href) {
        window.location.replace(address);
    }
}
