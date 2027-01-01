import { createHash } from 'node:crypto';
import { once } from 'node:events';
import { createServer } from 'node:net';
import { fileURLToPath } from 'node:url';

export const LOCALHOST = '127.0.0.1';

export const SHOP_FOLDER = fileURLToPath(new URL('../../', import.meta.url));

export const MEDUSA_FOLDER = fileURLToPath(
    new URL('../../apps/medusa/', import.meta.url),
);

const FIRST_PORT = 19_000;
const PORTS_PER_POOL = 32;
const POOLS_PER_CHECKOUT = 4;
const CHECKOUTS = 100;
const checkout =
    createHash('sha256').update(SHOP_FOLDER).digest().readUInt32BE() %
    CHECKOUTS;
let nextPort = 0;

export async function findFreePort(): Promise<number> {
    const pool = Number(process.env.VITEST_POOL_ID);
    if (!Number.isInteger(pool) || pool < 1 || pool > POOLS_PER_CHECKOUT) {
        throw new Error('The test worker needs its own port range.');
    }
    const group = checkout * POOLS_PER_CHECKOUT + pool - 1;
    for (let tried = 0; tried < PORTS_PER_POOL; tried += 1) {
        const port = FIRST_PORT + group * PORTS_PER_POOL + nextPort;
        nextPort = (nextPort + 1) % PORTS_PER_POOL;
        const server = createServer().listen(port, LOCALHOST);
        try {
            await once(server, 'listening');
        } catch (error) {
            if (
                error instanceof Error &&
                'code' in error &&
                error.code === 'EADDRINUSE'
            ) {
                continue;
            }
            throw error;
        }
        server.close();
        await once(server, 'close');
        return port;
    }
    throw new Error('No free port in the test worker range.');
}
