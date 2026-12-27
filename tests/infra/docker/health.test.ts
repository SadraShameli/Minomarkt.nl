import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { createServer, type IncomingMessage } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

import { afterEach, beforeEach, describe, expect, it } from 'vitest';

const script = resolve(import.meta.dirname, '../../../infra/docker/health.sh');
const SITE_KEY = 'invented';
const PAGES = ['/', '/producten/', '/cart/', '/afrekenen/'];

let asked: IncomingMessage[] = [];
let answer = 200;
let badPage: string | null = null;
let state: string;
const server = createServer((request, response) => {
    asked.push(request);
    response.writeHead(request.url === badPage ? 500 : answer).end();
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
            NODE_ENV: 'production',
            PATH: process.env.PATH ?? '',
            SHOP_PROGRAM: program,
            SHOP_STATE: state,
            SITE_ADDRESS: 'https://shop.example.test',
            SITE_KEY,
        },
        stdio: 'ignore',
    });
    const [code] = await once(child, 'exit');
    return code;
}

beforeEach(() => {
    state = mkdtempSync(join(tmpdir(), 'shop-health-'));
});

afterEach(async () => {
    rmSync(state, { recursive: true });
    asked = [];
    answer = 200;
    badPage = null;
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
        expect(asked[0]?.url).toBe(address);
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

describe('a new site', () => {
    const urls = () => asked.map(({ url }) => url);

    it('is good when the pages for ordering open, and looks only once', async () => {
        const settings = { PORT: `${await open()}` };
        expect(await check('web', settings)).toBe(0);
        expect(urls()).toEqual(['/internal/alive', ...PAGES]);
        expect(asked[1]?.headers['x-forwarded-host']).toBe('shop.example.test');

        asked = [];
        expect(await check('web', settings)).toBe(0);
        expect(urls()).toEqual(['/internal/alive']);
    });

    it.each(PAGES)('is bad while %s gives a fault', async (page) => {
        const settings = { PORT: `${await open()}` };
        badPage = page;
        expect(await check('web', settings)).not.toBe(0);
        badPage = null;
        expect(await check('web', settings)).toBe(0);
    });
});

describe('a program that hangs', () => {
    const start = () => {
        const program = spawn('sleep', ['60'], { stdio: 'ignore' });
        const ended = once(program, 'exit');
        writeFileSync(join(state, 'program'), `PROGRAM_ID=${program.pid}\n`);
        return { ended, program };
    };

    it('is ended after three questions without a good answer', async () => {
        const { ended, program } = start();
        const settings = { PORT: `${await open()}` };
        await check('medusa', settings);
        answer = 500;
        await check('medusa', settings);
        await check('medusa', settings);
        expect(program.signalCode).toBeNull();
        await check('medusa', settings);
        expect((await ended)[1]).toBe('SIGKILL');
    });

    it('is ended when Docker stopped the three questions before', async () => {
        const { ended } = start();
        writeFileSync(join(state, 'alive'), '');
        writeFileSync(join(state, 'failures'), '...');
        expect(await check('medusa', { PORT: '1' })).not.toBe(0);
        expect((await ended)[1]).toBe('SIGKILL');
    });

    it('stays when a good answer came in between, or none came yet', async () => {
        const { ended, program } = start();
        const settings = { PORT: `${await open()}` };
        for (const status of [500, 500, 500, 200, 500, 500, 200, 500]) {
            answer = status;
            await check('medusa', settings);
        }
        expect(program.signalCode).toBeNull();
        expect(existsSync(join(state, 'failures'))).toBe(true);
        program.kill();
        await ended;
    });
});
