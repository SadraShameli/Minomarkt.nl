import { handleTunnelRequestIfMatched } from '@sentry/nextjs';

const MOST_BYTES = 1024 ** 2;
const Status = { NotFound: 404, TooLarge: 413 } as const;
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
    if (Number(request.headers.get('content-length')) > MOST_BYTES) {
        return new Response(null, { status: Status.TooLarge });
    }
    const taken = await handleTunnelRequestIfMatched(
        new Request(request.url, {
            body: await request.arrayBuffer(),
            headers: pick(request.headers, PASSED_ON),
            method: 'POST',
        }),
    );
    if (taken === undefined) {
        return new Response(null, { status: Status.NotFound });
    }
    await taken.body?.cancel();
    return new Response(null, {
        headers: pick(taken.headers, PASSED_BACK),
        status: taken.status,
    });
}
