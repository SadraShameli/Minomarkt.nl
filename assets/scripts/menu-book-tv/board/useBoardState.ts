import { type Dispatch, type SetStateAction, useEffect, useState } from 'react';

import { AddressChange, changeAddress } from '~/scripts/utils';

export interface QueryBinding<T> {
    param: string;
    encode: (value: T) => string;
    decode: (raw: string) => T | null;
}

function storageUnavailable(key: string, error: unknown): void {
    if (!(error instanceof DOMException)) {
        throw error;
    }
    console.warn(
        `[Mino TV] storage is unavailable, keeping "${key}" in memory`,
        error,
    );
}

export function readStored(key: string): string | null {
    try {
        return window.localStorage.getItem(key);
    } catch (error) {
        storageUnavailable(key, error);
        return null;
    }
}

export function writeStored(key: string, value: string): void {
    try {
        window.localStorage.setItem(key, value);
    } catch (error) {
        storageUnavailable(key, error);
    }
}

function readQuery<T>(binding: QueryBinding<T>): T | null {
    const raw = new URLSearchParams(window.location.search).get(binding.param);
    return raw === null ? null : binding.decode(raw);
}

function writeQuery<T>(binding: QueryBinding<T>, value: T, fallback: T): void {
    const url = new URL(window.location.href);
    const encoded = binding.encode(value);
    if (encoded === binding.encode(fallback)) {
        url.searchParams.delete(binding.param);
    } else {
        url.searchParams.set(binding.param, encoded);
    }
    changeAddress(AddressChange.Replace, url.href, window.history.state);
}

export function useBoardState<T>(
    fallback: T,
    query: QueryBinding<T>,
    storageKey: string | null = null,
): [T, Dispatch<SetStateAction<T>>] {
    const [value, setValue] = useState<T>(() => {
        const stored = storageKey === null ? null : readStored(storageKey);

        return (
            readQuery(query) ??
            (stored === null ? null : query.decode(stored)) ??
            fallback
        );
    });

    useEffect(() => {
        if (storageKey !== null) {
            writeStored(storageKey, query.encode(value));
        }
        writeQuery(query, value, fallback);
    }, [fallback, query, storageKey, value]);

    return [value, setValue];
}
