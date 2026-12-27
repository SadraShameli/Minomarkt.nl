import { handleTunnelRequestIfMatched } from '@sentry/nextjs';

const NOT_FOUND = 404;
const PASSED_ON = ['content-length', 'origin', 'user-agent'] as const;
const PASSED_BACK = ['retry-after', 'x-sentry-rate-limits'] as const;

function pick(headers: Headers, names: readonly string[]): Headers {
    const picked = new Headers();
    for (const name of names) {
        const value = headers.get(name);
        if (value !== null) {
            picked.set(name, value);
        }
    }
    return picked;
}

export async function POST(request: Request): Promise<Response> {
    const taken = await handleTunnelRequestIfMatched(
        new Request(request, { headers: pick(request.headers, PASSED_ON) }),
    );
    if (taken === undefined) {
        return new Response(null, { status: NOT_FOUND });
    }
    await taken.body?.cancel();
    return new Response(null, {
        headers: pick(taken.headers, PASSED_BACK),
        status: taken.status,
    });
}
