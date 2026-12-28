import { readBody } from '@minomarkt/medusa/tests/sent-request';
import type { Mock } from 'vitest';

export { readBody } from '@minomarkt/medusa/tests/sent-request';

export interface SentRequest extends RequestInit {
    body?: string;
    headers?: Record<string, string>;
}

export type PretendFetch = (
    address: string,
    request: SentRequest,
) => Promise<Response>;

export function callOf(
    ask: Mock<PretendFetch>,
    place: number,
): Parameters<PretendFetch> {
    const call = ask.mock.calls[place];
    if (call === undefined) {
        throw new Error(`There is no request at place ${place}.`);
    }
    return call;
}

export function bodiesTo(ask: Mock<PretendFetch>, end: string): unknown[] {
    return ask.mock.calls
        .filter(([address]) => address.endsWith(end))
        .map(([, request]) => readBody(request));
}
