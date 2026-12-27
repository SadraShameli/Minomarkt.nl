import { tmpdir } from 'node:os';
import path from 'node:path';

import { z } from 'zod';

import { startMollie } from './mollie/server.ts';
import { startOutside } from './outside/server.ts';
import { startTelegram } from './telegram/server.ts';

const settings = z
    .object({
        GOOGLE_API_ROOT: z.url(),
        MOLLIE_API_ENDPOINT: z.url(),
        REDIS_URL: z.url(),
        TELEGRAM_API_ROOT: z.url(),
    })
    .parse(process.env);

const { port: molliePort } = new URL(settings.MOLLIE_API_ENDPOINT);
const mollie = startMollie({
    file: path.join(tmpdir(), `minomarkt-mollie-${molliePort}.json`),
    port: Number(molliePort),
});
const outside = startOutside({
    port: Number(new URL(settings.GOOGLE_API_ROOT).port),
    redisAddress: settings.REDIS_URL,
});
const telegram = startTelegram({
    port: Number(new URL(settings.TELEGRAM_API_ROOT).port),
});
console.log(`Pretend Mollie: ${mollie.address}`);
console.log(`Pretend Google and Brevo: ${outside.address}`);
console.log(`Pretend Telegram: ${telegram.address}`);
