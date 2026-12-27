import { tmpdir } from 'node:os';
import path from 'node:path';

import { z } from 'zod';

import { startMollie } from './mollie/server.ts';
import { startTelegram } from './telegram/server.ts';

const { MOLLIE_API_ENDPOINT, TELEGRAM_API_ROOT } = z
    .object({ MOLLIE_API_ENDPOINT: z.url(), TELEGRAM_API_ROOT: z.url() })
    .parse(process.env);

const mollie = startMollie({
    file: path.join(tmpdir(), 'minomarkt-mollie.json'),
    port: Number(new URL(MOLLIE_API_ENDPOINT).port),
});
const telegram = startTelegram({
    port: Number(new URL(TELEGRAM_API_ROOT).port),
});
console.log(`Pretend Mollie: ${mollie.address}`);
console.log(`Pretend Telegram: ${telegram.address}`);
