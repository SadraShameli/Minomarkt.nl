import type { ReactElement } from 'react';
import { describe, expect, it, vi } from 'vitest';

import { ContentPage } from '~/views/content-page';
import { PageFrame } from '~/views/page-frame';

import { NO_SEARCH } from './page';

vi.mock('~/server/content/page-links', () => ({ readPageLinks: vi.fn() }));
vi.mock('~/views/index', () => ({ pickView: vi.fn(), VIEWS: {} }));
vi.mock('~/views/page-frame', () => ({ PageFrame: vi.fn() }));

function typeOf({ type }: ReactElement): unknown {
    return type;
}

describe('a page of Payload', () => {
    it('stands in its frame', () => {
        const page = ContentPage({ address: '/x/', searchParams: NO_SEARCH });
        expect(typeOf(page)).toBe(PageFrame);
    });
});
