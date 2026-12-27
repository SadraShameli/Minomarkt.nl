import type { QueryKey } from '@tanstack/react-query';
import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useEffectEvent, useSyncExternalStore } from 'react';

import { LIVE_ADDRESS, LiveChange, type LiveKind } from '~/lib/live-change';

import { LIVE_MS } from './fresh.ts';

const CONNECT_AGAIN_MS = 10_000;

type Hear = (change: LiveChange) => void;

const pages = new Set<Hear>();
const watchers = new Set<() => void>();
let source: EventSource | null = null;
let retry: ReturnType<typeof setTimeout> | undefined;
let isConnected = false;

function setConnected(value: boolean): void {
    if (isConnected !== value) {
        isConnected = value;
        for (const watch of watchers) {
            watch();
        }
    }
}

function readChange(text: string): LiveChange | null {
    try {
        return LiveChange.safeParse(JSON.parse(text)).data ?? null;
    } catch {
        return null;
    }
}

function disconnect(): void {
    clearTimeout(retry);
    source?.close();
    source = null;
    setConnected(false);
}

function connect(): void {
    disconnect();
    const opened = new EventSource(LIVE_ADDRESS, { withCredentials: true });
    opened.addEventListener('open', () => setConnected(true));
    opened.addEventListener('message', ({ data }) => {
        const change = readChange(String(data));
        if (change) {
            for (const hear of pages) {
                hear(change);
            }
        }
    });
    opened.addEventListener('error', () => {
        setConnected(false);
        if (opened.readyState === EventSource.CLOSED) {
            clearTimeout(retry);
            retry = setTimeout(connect, CONNECT_AGAIN_MS);
        }
    });
    source = opened;
}

function join(hear: Hear): () => void {
    pages.add(hear);
    if (pages.size === 1) {
        connect();
    }
    return () => {
        pages.delete(hear);
        if (pages.size === 0) {
            disconnect();
        }
    };
}

function watchConnection(watch: () => void): () => void {
    watchers.add(watch);
    return () => {
        watchers.delete(watch);
    };
}

export function useLive(
    kinds: readonly LiveKind[],
    keys: readonly QueryKey[],
    everyMs: number = LIVE_MS,
): { readonly isConnected: boolean } {
    const client = useQueryClient();

    const readAgain = useEffectEvent(() => {
        for (const queryKey of keys) {
            void client.invalidateQueries({ queryKey });
        }
    });

    const hear = useEffectEvent(({ kind }: LiveChange) => {
        if (kinds.includes(kind)) {
            readAgain();
        }
    });

    useEffect(() => {
        const timer = setInterval(() => readAgain(), everyMs);
        return () => clearInterval(timer);
    }, [everyMs]);

    useEffect(() => join((change) => hear(change)), []);

    return {
        isConnected: useSyncExternalStore(watchConnection, () => isConnected),
    };
}
