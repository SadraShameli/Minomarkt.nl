import { ProblemCode } from '@minomarkt/shared/problems';
import { NextRequest } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { GET } from '~/app/(site)/voorbeeld/route';
import { readPreviewCode } from '~/server/preview';

const { draft, jar, readDish, readPackage } = vi.hoisted(() => ({
    draft: { isEnabled: false },
    jar: new Map<string, { maxAge?: number; value: string }>(),
    readDish: vi.fn(),
    readPackage: vi.fn(),
}));

vi.mock('~/environment', () => ({
    environment: { SITE_ADDRESS: 'https://shop.example.test' },
}));
vi.mock('next/headers', () => ({
    cookies: () =>
        Promise.resolve({
            get: (name: string) => jar.get(name),
            set: (cookie: { name: string; value: string }) =>
                jar.set(cookie.name, cookie),
        }),
    draftMode: () =>
        Promise.resolve({
            enable: () => {
                draft.isEnabled = true;
            },
            isEnabled: draft.isEnabled,
        }),
}));
vi.mock('~/server/shop', () => ({ readDish, readPackage }));

const QUESTION = 'code=geheim&kind=dish&address=kebab';

function open(question: string): Promise<Response> {
    return GET(
        new NextRequest(`https://shop.example.test/voorbeeld/?${question}`),
    );
}

beforeEach(() => {
    vi.resetAllMocks();
    jar.clear();
    draft.isEnabled = false;
    readDish.mockResolvedValue({ dish: {} });
    readPackage.mockResolvedValue({ package: {} });
});

describe('the preview of a dish', () => {
    it('opens the dish and keeps the code for one hour', async () => {
        const answer = await open(QUESTION);
        expect(answer.status).toBe(303);
        expect(answer.headers.get('location')).toBe(
            'https://shop.example.test/product/kebab/',
        );
        expect(answer.headers.get('cache-control')).toBe('no-store');
        expect(answer.headers.get('x-robots-tag')).toBe('noindex');
        expect(jar.get('__Host-mino_preview')?.maxAge).toBe(3600);
        await expect(readPreviewCode('dish', 'kebab')).resolves.toBe('geheim');
    });

    it('gives the code to that dish only', async () => {
        await open(QUESTION);
        await expect(readPreviewCode('dish', 'pizza')).resolves.toBeNull();
        await expect(readPreviewCode('package', 'kebab')).resolves.toBeNull();
    });

    it('opens nothing when Medusa refuses the code', async () => {
        readDish.mockResolvedValue({ code: ProblemCode.NotFound, values: {} });
        expect((await open(QUESTION)).status).toBe(404);
        expect(draft.isEnabled).toBe(false);
        expect(jar.size).toBe(0);
    });

    it.each([
        '',
        'code=geheim',
        'code=&kind=dish&address=kebab',
        'code=geheim&kind=page&address=kebab',
    ])('refuses the question %o', async (question) => {
        expect((await open(question)).status).toBe(404);
        expect(readDish).not.toHaveBeenCalled();
    });

    it('gives no code without the preview, or from a broken cookie', async () => {
        await open(QUESTION);
        draft.isEnabled = false;
        await expect(readPreviewCode('dish', 'kebab')).resolves.toBeNull();
        draft.isEnabled = true;
        jar.set('__Host-mino_preview', { value: '{' });
        await expect(readPreviewCode('dish', 'kebab')).resolves.toBeNull();
    });
});
