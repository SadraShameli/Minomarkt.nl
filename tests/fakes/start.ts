import { tmpdir } from 'node:os';
import path from 'node:path';

import { z } from 'zod';

import { startMollie } from './mollie/server.ts';
import { startOutside } from './outside/server.ts';
import { startTelegram } from './telegram/server.ts';

const { GOOGLE_API_ROOT, MOLLIE_API_ENDPOINT, REDIS_URL, TELEGRAM_API_ROOT } = z
    .object({
        GOOGLE_API_ROOT: z.url(),
        MOLLIE_API_ENDPOINT: z.url(),
        REDIS_URL: z.url(),
        TELEGRAM_API_ROOT: z.url(),
    })
    .parse(process.env);

const mollie = startMollie({
    file: path.join(tmpdir(), 'minomarkt-mollie.json'),
    port: Number(new URL(MOLLIE_API_ENDPOINT).port),
});
const outside = startOutside({
    port: Number(new URL(GOOGLE_API_ROOT).port),
    redisAddress: REDIS_URL,
});
const telegram = startTelegram({
    port: Number(new URL(TELEGRAM_API_ROOT).port),
});
console.log(`Pretend Mollie: ${mollie.address}`);
console.log(`Pretend Google and Brevo: ${outside.address}`);
console.log(`Pretend Telegram: ${telegram.address}`);
