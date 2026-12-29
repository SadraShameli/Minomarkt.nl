import type { ReactElement } from 'react';
import { describe, expect, it, vi } from 'vitest';

import { ContentPage, OpenPageView } from '~/views/content-page';
import { PageFrame } from '~/views/page-frame';

import { NO_SEARCH, openPage } from './page';

const { pickView } = vi.hoisted(() => ({ pickView: vi.fn() }));

vi.mock('~/server/content/page-links', () => ({ readPageLinks: vi.fn() }));
vi.mock('~/views/pick-view', () => ({ pickView }));
vi.mock('~/views/page-frame', () => ({ PageFrame: vi.fn() }));

function typeOf({ type }: ReactElement): unknown {
    return type;
}

describe('a page of Payload', () => {
    it('stands in its frame', () => {
        const page = ContentPage({
            address: '/x/',
            searchParams: NO_SEARCH,
            views: {},
        });
        expect(typeOf(page)).toBe(PageFrame);
    });

    it('says which view its route does not have', async () => {
        pickView.mockReturnValue('screen');
        await expect(
            OpenPageView({
                page: openPage(),
                searchParams: NO_SEARCH,
                views: {},
            }),
        ).rejects.toThrow('asks for the view screen');
    });
});
