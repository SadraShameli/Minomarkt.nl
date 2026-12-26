import { once } from 'node:events';
import { createServer } from 'node:net';
import { fileURLToPath } from 'node:url';

export const LOCALHOST = '127.0.0.1';

export const SHOP_FOLDER = fileURLToPath(new URL('../../', import.meta.url));

export const MEDUSA_FOLDER = fileURLToPath(
    new URL('../../apps/medusa/', import.meta.url),
);

export async function findFreePort(): Promise<number> {
    const server = createServer().listen(0, LOCALHOST);
    await once(server, 'listening');
    const address = server.address();
    server.close();
    await once(server, 'close');
    if (address === null || typeof address === 'string') {
        throw new Error('This computer gave no free port.');
    }
    return address.port;
}
