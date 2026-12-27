import { ProblemCode } from '@minomarkt/shared/problems';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { openPage, readOpenedPage } from '~/server/page-password';

const { content, jar, startTry } = vi.hoisted(() => ({
    content: {
        readClosedPage: vi.fn(),
        readPage: vi.fn(),
        readPagePassword: vi.fn(),
    },
    jar: new Map<string, { readonly value: string }>(),
    startTry: vi.fn(),
}));

vi.mock('~/environment', () => ({
    environment: { PAYLOAD_SECRET: 'invented-secret-of-this-test-only' },
}));
vi.mock('next/headers', () => ({
    cookies: () =>
        Promise.resolve({
            get: (name: string) => jar.get(name),
            set: (cookie: { name: string; value: string }) =>
                jar.set(cookie.name, cookie),
        }),
}));
vi.mock('~/server/content/pages', () => content);
vi.mock('~/server/visitor-address', () => ({
    readVisitorAddress: () => Promise.resolve('192.0.2.1'),
}));
vi.mock('~/server/wrong-tries', () => ({ startTry }));

const PASSWORD = 'proefwoord';
const CLOSED = {
    address: '/besloten/',
    id: '3',
    isOutOfGoogle: false,
    needsPassword: true,
    title: 'Besloten',
    titleLanguages: [],
    updatedAt: '2027-01-09T12:00:00.000Z',
} as const;
const OPEN = { ...CLOSED, blocks: [], needsPassword: false };

const giveBack = vi.fn();

beforeEach(() => {
    vi.resetAllMocks();
    jar.clear();
    content.readPage.mockResolvedValue(CLOSED);
    content.readPagePassword.mockResolvedValue(PASSWORD);
    content.readClosedPage.mockResolvedValue(OPEN);
    startTry.mockResolvedValue({ giveBack, waitSeconds: 0 });
});

describe('a page behind a password', () => {
    it('stays closed without a try', async () => {
        await expect(readOpenedPage(CLOSED)).resolves.toBeNull();
        expect(content.readClosedPage).not.toHaveBeenCalled();
    });

    it('opens with the right password, for ten days', async () => {
        await expect(openPage(CLOSED.address, PASSWORD)).resolves.toBeNull();
        expect(giveBack).toHaveBeenCalledOnce();
        expect(jar.get('mino_page_3')).toMatchObject({
            httpOnly: true,
            maxAge: 864_000,
            secure: true,
        });
        expect(jar.get('mino_page_3')?.value).not.toContain(PASSWORD);
        await expect(readOpenedPage(CLOSED)).resolves.toBe(OPEN);
    });

    it('counts a wrong password and stays closed', async () => {
        await expect(openPage(CLOSED.address, 'fout')).resolves.toEqual({
            code: ProblemCode.WrongPassword,
            values: {},
        });
        expect(giveBack).not.toHaveBeenCalled();
        expect(jar.size).toBe(0);
    });

    it('refuses even the right password after too many tries', async () => {
        startTry.mockResolvedValue({ giveBack, waitSeconds: 300 });
        await expect(openPage(CLOSED.address, PASSWORD)).resolves.toMatchObject(
            {
                code: ProblemCode.TooManyAttempts,
                values: { waitSeconds: 300 },
            },
        );
        expect(jar.size).toBe(0);
    });

    it('closes for everyone when the password changes', async () => {
        await openPage(CLOSED.address, PASSWORD);
        content.readPagePassword.mockResolvedValue('nieuw-woord');
        await expect(readOpenedPage(CLOSED)).resolves.toBeNull();
    });

    it('does not open with the cookie of another page', async () => {
        await openPage(CLOSED.address, PASSWORD);
        const pass = jar.get('mino_page_3');
        jar.set('mino_page_4', { value: pass?.value ?? '' });
        await expect(
            readOpenedPage({ ...CLOSED, id: '4' }),
        ).resolves.toBeNull();
    });

    it('says when the page is gone', async () => {
        content.readPage.mockResolvedValue(null);
        await expect(openPage('/weg/', PASSWORD)).resolves.toMatchObject({
            code: ProblemCode.NotFound,
        });
        expect(startTry).not.toHaveBeenCalled();
    });
});
