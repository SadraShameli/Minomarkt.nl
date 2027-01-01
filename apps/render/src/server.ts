import { createHash, timingSafeEqual } from 'node:crypto';

import { CHOICES } from '@minomarkt/observability/choices';
import { noteRequest, startFigures } from '@minomarkt/observability/figures';
import { startLogLines } from '@minomarkt/observability/log-lines';
import { logger } from '@minomarkt/observability/logger';
import { cleanLogs } from '@minomarkt/observability/logs';
import { aboutRequest } from '@minomarkt/observability/requests';
import { cleanText } from '@minomarkt/observability/scrub';

import { PageBrowser } from './browser.ts';
import { readEnvironment } from './environment.ts';
import { Queue } from './queue.ts';
import {
    ERROR_STATUS,
    readImageRequest,
    readPdfRequest,
    RENDER_LIMITS,
    RenderError,
    RenderProblem,
    requireAnswerSize,
} from './schemas.ts';

cleanLogs();
startLogLines('render');
await startFigures('render');

const environment = readEnvironment();
const browser = new PageBrowser(environment.chromiumPath, environment.siteKey);
const queue = new Queue(RENDER_LIMITS.atTheSameTime);
const siteKeyHash = hash(environment.siteKey);

interface FileKind<T> {
    make: (wanted: T, signal: AbortSignal) => Promise<Uint8Array>;
    read: (body: unknown, siteUrl: URL) => T;
    type: string;
}

type Handler = (request: Request) => Promise<Response> | Response;

const server = Bun.serve({
    idleTimeout: (RENDER_LIMITS.milliseconds / 1000) * 2,
    maxRequestBodySize: RENDER_LIMITS.requestBytes,
    port: environment.port,
    routes: {
        '/health': { GET: () => new Response('OK') },
        '/pdf': {
            POST: withKey((request) =>
                timed('/pdf', () =>
                    answerFile(request, {
                        make: (wanted, signal) =>
                            browser.makePdf(wanted, signal),
                        read: readPdfRequest,
                        type: 'application/pdf',
                    }),
                ),
            ),
        },
        '/image': {
            POST: withKey((request) =>
                timed('/image', () =>
                    answerFile(request, {
                        make: (wanted, signal) =>
                            browser.makeImage(wanted, signal),
                        read: readImageRequest,
                        type: 'image/png',
                    }),
                ),
            ),
        },
    },
    fetch: notFound,
});

for (const signal of ['SIGTERM', 'SIGINT'] as const) {
    process.once(signal, () => {
        void stop().then(() => process.exit(0));
    });
}

async function stop(): Promise<void> {
    await server.stop();
    await browser.stop();
}

function withKey(handler: Handler): Handler {
    return (request) => {
        const given = hash(request.headers.get('x-site-key') ?? '');
        return timingSafeEqual(given, siteKeyHash)
            ? handler(request)
            : notFound();
    };
}

async function timed(
    route: string,
    answer: () => Promise<Response>,
): Promise<Response> {
    const startedAt = performance.now();
    const response = await answer();
    noteRequest(
        aboutRequest('POST', route, response.status),
        (performance.now() - startedAt) / 1000,
    );
    return response;
}

async function answerFile<T>(
    request: Request,
    { make, read, type }: FileKind<T>,
): Promise<Response> {
    const tooSlow = AbortSignal.timeout(RENDER_LIMITS.milliseconds);
    const signal = AbortSignal.any([tooSlow, request.signal]);
    try {
        const wanted = read(await readBody(request), environment.siteUrl);
        const file = await queue.run(signal, () => make(wanted, signal));
        requireAnswerSize(file.byteLength);
        return new Response(new Uint8Array(file), {
            headers: { 'cache-control': 'no-store', 'content-type': type },
        });
    } catch (error) {
        return answerProblem(toProblem(error, signal));
    }
}

async function readBody(request: Request): Promise<unknown> {
    try {
        return await request.json();
    } catch (error) {
        throw new RenderProblem(
            RenderError.InvalidRequest,
            'The request is not JSON',
            { cause: error },
        );
    }
}

function toProblem(error: unknown, signal: AbortSignal): RenderProblem {
    if (signal.aborted) {
        return new RenderProblem(
            RenderError.TooSlow,
            'The file was not ready within 20 seconds',
        );
    }
    if (error instanceof RenderProblem) {
        return error;
    }
    logger.error('A file could not be made.', error);
    return new RenderProblem(RenderError.Failed, 'The file could not be made', {
        cause: error,
    });
}

function answerProblem(problem: RenderProblem): Response {
    return Response.json(
        {
            ...(problem.code === RenderError.Failed && {
                cause: cleanText(String(problem.cause), CHOICES.addressWords),
            }),
            code: problem.code,
            text: problem.message,
        },
        { status: ERROR_STATUS[problem.code] },
    );
}

function notFound(): Response {
    return new Response(null, { status: 404 });
}

function hash(value: string): Buffer {
    return createHash('sha256').update(value).digest();
}
