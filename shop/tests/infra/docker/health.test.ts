import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { createServer, type IncomingMessage } from 'node:http';
import type { AddressInfo } from 'node:net';
import { resolve } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

const script = resolve(
    import.meta.dirname,
    '../../../infra/docker/health.sh',
);
const SITE_KEY = 'invented';

let asked: IncomingMessage[] = [];
let answer = 200;
const server = createServer((request, response) => {
    asked.push(request);
    response.writeHead(answer).end();
});

async function open(): Promise<number> {
    server.listen(0, '127.0.0.1');
    await once(server, 'listening');
    return (server.address() as AddressInfo).port;
}

async function check(
    program: string,
    settings: Readonly<Record<string, string>>,
): Promise<unknown> {
    const child = spawn('bash', [script], {
        env: {
            ...settings,
            PATH: process.env.PATH ?? '',
            SHOP_PROGRAM: program,
            SITE_KEY,
        },
        stdio: 'ignore',
    });
    const [code] = await once(child, 'exit');
    return code;
}

afterEach(async () => {
    asked = [];
    answer = 200;
    if (server.listening) {
        server.close();
        await once(server, 'close');
    }
});

describe('the health of a program', () => {
    it.each([
        ['web', 'PORT', '/internal/alive'],
        ['render', 'RENDER_PORT', '/internal/alive'],
        ['medusa', 'PORT', '/health'],
        ['worker', 'PORT', '/health'],
    ])('of %s is asked at its own address', async (program, name, address) => {
        const port = await open();
        expect(await check(program, { [name]: `${port}` })).toBe(0);
        expect(asked.map(({ url }) => url)).toEqual([address]);
        expect(asked[0]?.headers['x-site-key']).toBe(SITE_KEY);
    });

    it.each([404, 500])('is bad with the answer %i', async (status) => {
        const port = await open();
        answer = status;
        expect(await check('web', { PORT: `${port}` })).not.toBe(0);
    });

    it('is bad when nothing answers', async () => {
        expect(await check('web', { PORT: '1' })).not.toBe(0);
    });

    it('is bad for an unknown program', async () => {
        expect(await check('other', { PORT: '1' })).not.toBe(0);
    });
});
