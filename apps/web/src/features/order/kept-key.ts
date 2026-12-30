import { splitLocale } from '@minomarkt/shared/locale-path';
import * as z from 'zod/mini';

import { hasPrivateParameter } from '~/features/measuring/private-address';
import { Parameter } from '~/lib/parameters';
import { folders } from '~/lib/routes';

const KEPT_KEY = 'minoOrderKey';
const KEPT_PATH = 'minoOrderPath';

const EntryWithKey = z.looseObject({
    [KEPT_KEY]: z.string().check(z.minLength(1)),
    [KEPT_PATH]: z._default(z.nullable(z.string()), null),
});
const AnyEntry = z.looseObject({});

function readKeptKey(): string | null {
    const entry = EntryWithKey.safeParse(window.history.state);
    if (!entry.success) {
        return null;
    }
    const path = window.location.pathname;
    const saved = entry.data[KEPT_PATH];
    const { pathname } = splitLocale(path);
    const prefix = `${folders.orderReceived}/`;
    if (
        (saved !== null && saved !== path) ||
        !pathname.startsWith(prefix) ||
        !/^\d{1,12}\/?$/.test(pathname.slice(prefix.length))
    ) {
        return null;
    }
    return entry.data[KEPT_KEY];
}

function hasCleanAddress(): boolean {
    return !hasPrivateParameter(window.location.href);
}

export function takeKeyOutOfAddress(key: string | null): void {
    if (hasCleanAddress()) {
        return;
    }
    window.history.replaceState(
        key === null
            ? null
            : { [KEPT_KEY]: key, [KEPT_PATH]: window.location.pathname },
        '',
        window.location.pathname,
    );
}

export function keepKey(key: string | null): void {
    if (
        key === null ||
        new URL(window.location.href).searchParams.has(Parameter.Key) ||
        readKeptKey() === key
    ) {
        return;
    }
    const entry = AnyEntry.safeParse(window.history.state);
    window.history.replaceState(
        {
            ...(entry.success && entry.data),
            [KEPT_KEY]: key,
            [KEPT_PATH]: window.location.pathname,
        },
        '',
    );
}

export function addressWithKey(): URL {
    const address = new URL(window.location.href);
    const key = readKeptKey();
    if (key !== null && !address.searchParams.has(Parameter.Key)) {
        address.searchParams.set(Parameter.Key, key);
    }
    return address;
}

export function putKeyBack(): void {
    const address = addressWithKey();
    if (address.href !== window.location.href) {
        window.location.replace(address);
    }
}
