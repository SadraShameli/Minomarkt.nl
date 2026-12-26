import { once } from 'node:events';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import type { RequestListener, Server } from 'node:http';
import { createRequire } from 'node:module';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { configManager } from '@medusajs/framework/config';
import { ApiLoader } from '@medusajs/framework/http';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { bodyRoutes } from '../../../apps/medusa/src/api/middlewares.ts';
import {
    Access,
    Method,
} from '../../../apps/medusa/src/api/rules/types.ts';
import { LOCALHOST } from '../places.ts';

type LoaderChoices = ConstructorParameters<typeof ApiLoader>[0];

type App = LoaderChoices['app'] & {
    listen: (port: number, host: string) => Server;
    use: (handler: RequestListener) => void;
};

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
    return fromMedusa('express')();
}

async function send(name: string, body: string) {
    const { port } = server.address() as AddressInfo;
    const response = await fetch(`http://${LOCALHOST}:${port}/${name}`, {
        body,
        headers: { 'content-type': 'application/json' },
        method: 'POST',
    });
    return { answer: await response.json(), status: response.status };
}

beforeAll(async () => {
    folder = await mkdtemp(join(tmpdir(), 'minomarkt-body-'));
    const rule = { method: Method.Post, role: Access.Open } as const;
    const routes = bodyRoutes([
        { ...rule, address: '/large', body: { sizeLimit: '3mb' } },
        { ...rule, address: '/raw', body: { preserveRawBody: true } },
        { ...rule, address: '/plain' },
    ]);
    await writeFile(
        join(folder, 'middlewares.js'),
        `exports.default = ${JSON.stringify({ routes })};`,
    );
    for (const name of ['large', 'raw', 'plain']) {
        await mkdir(join(folder, name));
        await writeFile(join(folder, name, 'route.js'), ANSWER);
    }
    configManager.loadConfig({
        baseDir: folder,
        projectConfig: { http: {} },
    } as Parameters<typeof configManager.loadConfig>[0]);
    const log = { debug: () => {}, error: () => {}, info: () => {} };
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
    server?.close();
    await rm(folder, { force: true, recursive: true });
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
