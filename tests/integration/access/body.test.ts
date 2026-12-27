import { once } from 'node:events';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import type { RequestListener, Server } from 'node:http';
import { createRequire } from 'node:module';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { configManager } from '@medusajs/framework/config';
import { ApiLoader } from '@medusajs/framework/http';
import { bodyRoutes } from '@minomarkt/medusa/src/api/middlewares';
import { Access, Method } from '@minomarkt/medusa/src/api/rules/types';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';

import { LOCALHOST } from '../places.ts';

type LoaderChoices = ConstructorParameters<typeof ApiLoader>[0];

type App = LoaderChoices['app'] & {
    listen: (port: number, host: string) => Server;
    use: (handler: RequestListener) => void;
};

const MakeApp = z.custom<() => App>((value) => typeof value === 'function');
const LARGE = JSON.stringify({ text: 'x'.repeat(1_000_000) });
const ODD = '{ "b":1,\n "a" : "\\u00e9é" }';
const ANSWER =
    'exports.POST = (request, response) => response.json({ raw: request.rawBody?.toString() ?? null });';

let folder: string;
let server: Server;

function makeApp(): App {
    const fromMedusa = createRequire(
        createRequire(import.meta.url).resolve('@medusajs/medusa/package.json'),
    );
    return MakeApp.parse(fromMedusa('express'))();
}

async function send(name: string, body: string) {
    const { port } = server.address() as AddressInfo;
    const response = await fetch(`http://${LOCALHOST}:${port}/${name}`, {
        body,
        headers: { 'content-type': 'application/json' },
        method: 'POST',
    });
    const answer: unknown = await response.json();
    return { answer, status: response.status };
}

beforeAll(async () => {
    folder = await mkdtemp(path.join(tmpdir(), 'minomarkt-body-'));
    const rule = { method: Method.Post, role: Access.Open } as const;
    const routes = bodyRoutes([
        { ...rule, address: '/large', body: { sizeLimit: '3mb' } },
        { ...rule, address: '/raw', body: { preserveRawBody: true } },
        { ...rule, address: '/plain' },
    ]);
    await writeFile(
        path.join(folder, 'middlewares.js'),
        `exports.default = ${JSON.stringify({ routes })};`,
    );
    for (const name of ['large', 'raw', 'plain']) {
        await mkdir(path.join(folder, name));
        await writeFile(path.join(folder, name, 'route.js'), ANSWER);
    }
    configManager.loadConfig({
        baseDir: folder,
        projectConfig: { http: {} },
    } as Parameters<typeof configManager.loadConfig>[0]);
    const log = { debug: vi.fn(), error: vi.fn(), info: vi.fn() };
    const scope = { resolve: () => log };
    const app = makeApp();
    app.use((request, _response, next?: () => void) => {
        Object.assign(request, { scope });
        next?.();
    });
    await new ApiLoader({
        app,
        container: scope as unknown as LoaderChoices['container'],
        sourceDir: folder,
    }).load();
    server = app.listen(0, LOCALHOST);
    await once(server, 'listening');
});

afterAll(async () => {
    try {
        server.close();
    } finally {
        await rm(folder, { force: true, recursive: true });
    }
});

describe('the body of a call', () => {
    it('may be 1 MB only on an address with its own limit', async () => {
        expect((await send('large', LARGE)).status).toBe(200);
        expect((await send('plain', LARGE)).status).toBe(413);
        expect((await send('raw', LARGE)).status).toBe(413);
    });

    it('stays the same to the letter where the rule keeps it', async () => {
        expect((await send('raw', ODD)).answer).toEqual({ raw: ODD });
        expect((await send('plain', ODD)).answer).toEqual({ raw: null });
    });
});
