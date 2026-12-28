import { type NextRequest, userAgent } from 'next/server';

export const PRIVATE_HEADERS = {
    'cache-control': 'no-store',
    'referrer-policy': 'no-referrer',
} as const;

const READING_METHODS: ReadonlySet<string> = new Set(['GET', 'HEAD']);

export function isReading(method: string): boolean {
    return READING_METHODS.has(method);
}

const LOADED_AHEAD = /prefetch|prerender/i;
const AHEAD_HEADERS = ['sec-purpose', 'purpose', 'x-moz'] as const;

function isLoadedAhead({ headers }: NextRequest): boolean {
    return AHEAD_HEADERS.some((name) =>
        LOADED_AHEAD.test(headers.get(name) ?? ''),
    );
}

export function isPersonOpeningPage(request: NextRequest): boolean {
    return (
        request.method === 'GET' &&
        (request.headers.get('accept') ?? '').includes('text/html') &&
        !isLoadedAhead(request) &&
        !userAgent(request).isBot
    );
}
