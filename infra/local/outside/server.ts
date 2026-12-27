import { withRedis } from '@minomarkt/observing/redis';
import { z } from 'zod';

import { answerBrevo } from './brevo.ts';
import { answerGoogle } from './google.ts';

const BREVO = '/brevo/';
const GOOGLE = '/google/';

interface Settings {
    readonly port: number;
    readonly redisAddress: string;
}

export interface BrevoCall {
    readonly body: unknown;
    readonly method: string;
    readonly path: string;
}

export interface PretendOutside {
    readonly address: string;
    readonly brevoCalls: readonly BrevoCall[];
    readonly stop: () => Promise<void>;
}

export function startOutside({
    port,
    redisAddress,
}: Settings): PretendOutside {
    const brevoCalls: BrevoCall[] = [];
    const server = Bun.serve({
        hostname: 'localhost',
        port,
        fetch: async (request) => {
            const { pathname, search } = new URL(request.url);
            if (pathname.startsWith(GOOGLE)) {
                const asked = `${pathname.slice(GOOGLE.length)}${search}`;
                return answerGoogle(
                    new Request(`https://${asked}`, request),
                    (work) => withRedis(redisAddress, work),
                );
            }
            if (!pathname.startsWith(BREVO)) {
                return new Response('Nep-Google en nep-Brevo');
            }
            const text = await request.text();
            const call = {
                body: text === '' ? null : JSON.parse(text),
                method: request.method,
                path: decodeURIComponent(pathname.slice(BREVO.length)),
            };
            brevoCalls.push(call);
            return answerBrevo(call, request.signal);
        },
    });
    return {
        address: `http://localhost:${server.port}`,
        brevoCalls,
        stop: () => server.stop(true),
    };
}

export function outsideSettings(address: string) {
    return {
        BREVO_API_ROOT: `${address}/brevo`,
        GOOGLE_API_ROOT: `${address}/google`,
    };
}

if (import.meta.main) {
    const { OUTSIDE_PORT, REDIS_URL } = z
        .object({
            OUTSIDE_PORT: z.coerce.number().int().positive(),
            REDIS_URL: z.url(),
        })
        .parse(process.env);
    startOutside({ port: OUTSIDE_PORT, redisAddress: REDIS_URL });
}
