import { LimitName } from '@minomarkt/shared/limits';
import { mayLeave, OutsideService } from '@minomarkt/shared/mode';
import { handleTunnelRequest } from '@sentry/nextjs';

import { visitorAddress } from '~/lib/visitor-address';
import { startTry } from '~/server/wrong-tries';

const MOST_BYTES = 1024 ** 2;
const UNKNOWN_VISITOR = 'unknown';

const Status = {
    LengthMissing: 411,
    NotFound: 404,
    TooLarge: 413,
    TooMany: 429,
} as const;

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

function answer(status: number, headers = new Headers()): Response {
    headers.set('cache-control', 'no-store');
    return new Response(null, { headers, status });
}

export async function passOnReport(request: Request): Promise<Response> {
    const dsn = process.env.NEXT_PUBLIC_SENTRY_DSN;
    if (!dsn || !mayLeave(OutsideService.ErrorReports)) {
        return answer(Status.NotFound);
    }
    const bytes = Number(request.headers.get('content-length'));
    if (!(bytes > 0)) {
        return answer(Status.LengthMissing);
    }
    if (bytes > MOST_BYTES) {
        return answer(Status.TooLarge);
    }
    const { waitSeconds } = await startTry(
        LimitName.ErrorReports,
        visitorAddress(request.headers) ?? UNKNOWN_VISITOR,
    );
    if (waitSeconds > 0) {
        return answer(
            Status.TooMany,
            new Headers({ 'retry-after': String(waitSeconds) }),
        );
    }
    const taken = await handleTunnelRequest(
        new Request(request.url, {
            body: await request.arrayBuffer(),
            headers: pick(request.headers, PASSED_ON),
            method: 'POST',
        }),
        { allowedDsns: [dsn] },
    );
    await taken.body?.cancel();
    return answer(taken.status, pick(taken.headers, PASSED_BACK));
}
