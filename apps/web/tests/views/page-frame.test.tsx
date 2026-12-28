import type * as React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as z from 'zod';

import { PartMessages } from '~/components/part-messages';
import { PageFrame } from '~/views/page-frame';

import { openPage } from './page';

const { notFound, readOpenedPage, readPage } = vi.hoisted(() => ({
    notFound: vi.fn(),
    readOpenedPage: vi.fn(),
    readPage: vi.fn(),
}));

vi.mock('next/navigation', () => ({ notFound }));
vi.mock('react', async (load) => ({
    ...(await load<typeof React>()),
    cache: <Work,>(work: Work) => work,
}));
vi.mock('~/server/content/pages', () => ({ readPage }));
vi.mock('~/server/page-password', () => ({ readOpenedPage }));
vi.mock('~/views/block-boundary', () => ({ BlockBoundary: 'boundary' }));
vi.mock('~/views/page-records', () => ({ PageRecords: 'page-records' }));
vi.mock('~/views/password/on-demand', () => ({
    PasswordView: 'password-view',
}));

const CLOSED = { ...openPage({ title: 'Besloten' }), needsPassword: true };

const Shown = z.object({
    props: z.object({
        children: z.tuple([z.object({ type: z.unknown() })], z.unknown()),
    }),
});

function shownIn(element: unknown): unknown {
    return Shown.parse(element).props.children[0].type;
}

beforeEach(() => {
    vi.resetAllMocks();
    notFound.mockImplementation(() => {
        throw new Error('NOT_FOUND');
    });
});

describe('a page of Payload', () => {
    const show = () =>
        PageFrame({ address: '/x/', children: () => <article /> });

    it('is not found before anything is shown', async () => {
        readPage.mockResolvedValue(null);
        await expect(show()).rejects.toThrow('NOT_FOUND');
    });

    it('asks the password, and opens for who gave it', async () => {
        readPage.mockResolvedValue(CLOSED);
        readOpenedPage.mockResolvedValue(null);
        expect(shownIn(await show())).toBe(PartMessages);
        readOpenedPage.mockResolvedValue(openPage());
        expect(shownIn(await show())).toBe('article');
    });

    it('asks no cookie for an ordinary page', async () => {
        readPage.mockResolvedValue(openPage());
        expect(shownIn(await show())).toBe('article');
        expect(readOpenedPage).not.toHaveBeenCalled();
    });
});
