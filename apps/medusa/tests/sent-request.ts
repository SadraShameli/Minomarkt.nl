import type { Mock } from 'vitest';
import { z } from 'zod';

type Send = Mock<typeof fetch>;

function requestOf(send: Send, call: number) {
    const sent = send.mock.calls[call];
    if (!sent) {
        throw new Error(`There is no request ${call}.`);
    }
    const [address, options] = sent;
    return { address, options };
}

export function sentAddress(send: Send, call = 0): string {
    return new Request(requestOf(send, call).address).url;
}

export function readBody(options: RequestInit | undefined): unknown {
    return JSON.parse(z.string().parse(options?.body));
}

export function sentBody(send: Send, call = 0): unknown {
    return readBody(requestOf(send, call).options);
}
