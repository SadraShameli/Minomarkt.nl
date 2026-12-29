import { readdirSync } from 'node:fs';
import path from 'node:path';

import { beforeEach, describe, expect, it, vi } from 'vitest';

import { editorOnly } from '~/content/sign-in/editor-only';

vi.mock('~/environment', () => ({
    environment: {
        CMS_ADDRESS: 'https://cms.example.test',
        SITE_ADDRESS: 'https://shop.example.test',
    },
}));

const handle = vi.fn(async () => new Response('Payload'));
const gated = editorOnly(handle);

function ask(host: string, address: string, method = 'GET') {
    const slug = address.split('/').filter((part) => part !== '');
    return gated(
        new Request(`https://${host}/api/${address}`, {
            headers: { host },
            method,
        }),
        { params: Promise.resolve({ slug }) },
    );
}

beforeEach(() => {
    handle.mockClear();
});

describe('the API of Payload', () => {
    it.each([
        ['GET', 'pages'],
        ['POST', 'media'],
        ['PATCH', 'users/1'],
    ])('answers %s %s at its own host', async (method, address) => {
        const answer = await ask('cms.example.test', address, method);
        expect(answer.status).toBe(200);
    });

    it.each(['GET', 'HEAD'])(
        'gives the shop a file by its name with %s',
        async (method) => {
            const answer = await ask(
                'shop.example.test',
                'media/file/pizza.webp',
                method,
            );
            expect(answer.status).toBe(200);
        },
    );

    it.each([
        ['GET', 'pages'],
        ['GET', 'users/me'],
        ['GET', 'media'],
        ['GET', 'media/file'],
        ['GET', 'media/1'],
        ['GET', 'media/file/a/b'],
        ['POST', 'media'],
        ['POST', 'media/file/pizza.webp'],
        ['DELETE', 'media/file/pizza.webp'],
        ['OPTIONS', 'pages'],
    ])('has no %s %s at the shop', async (method, address) => {
        const answer = await ask('shop.example.test', address, method);
        expect(answer.status).toBe(404);
        expect(handle).not.toHaveBeenCalled();
    });

    it('takes an unknown host for the shop', async () => {
        const answer = await ask('web:3000', 'pages');
        expect(answer.status).toBe(404);
    });
});

describe('the folders of the shop under /api', () => {
    it('are all closed at the page editor', async () => {
        const { readFile } = await import('node:fs/promises');
        const source = path.join(import.meta.dirname, '../../../src');
        const proxy = await readFile(path.join(source, 'proxy.ts'), 'utf8');
        for (const folder of readdirSync(path.join(source, 'app/api'))) {
            expect(proxy).toContain(`    '${folder}',\n`);
        }
    });
});
