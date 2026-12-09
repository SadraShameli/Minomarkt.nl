import { useEffect, useState } from 'react';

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

function readStored(key: string): string | null {
    try {
        return window.localStorage.getItem(key);
    } catch (error) {
        storageUnavailable(key, error);
        return null;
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
    window.history.replaceState(window.history.state, '', url);
}

export function useBoardState<T>(
    key: string,
    fallback: T,
    parse: (raw: unknown) => T | null,
    serialize: (value: T) => unknown,
    query: QueryBinding<T>,
): [T, (value: T) => void] {
    const [value, setValue] = useState<T>(() => {
        const shared = readQuery(query);
        if (shared !== null) {
            return shared;
        }
        const stored = readStored(key);
        if (stored === null) {
            return fallback;
        }
        try {
            return parse(JSON.parse(stored)) ?? fallback;
        } catch (error) {
            if (!(error instanceof SyntaxError)) {
                throw error;
            }
            console.warn(`[Mino TV] ignoring unreadable "${key}"`, error);
            return fallback;
        }
    });

    useEffect(() => {
        try {
            window.localStorage.setItem(key, JSON.stringify(serialize(value)));
        } catch (error) {
            storageUnavailable(key, error);
        }
    }, [key, serialize, value]);

    useEffect(() => {
        writeQuery(query, value, fallback);
    }, [fallback, query, value]);

    return [value, setValue];
}
