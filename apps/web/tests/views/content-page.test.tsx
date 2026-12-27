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
    it.each([
        ['the missing page at the address of the proxy', '/~/', 'main'],
        ['every other address in its frame', '/x/', PageFrame],
    ])('shows %s', (_name, address, shown) => {
        const page = ContentPage({ address, searchParams: NO_SEARCH });
        expect(typeOf(page)).toBe(shown);
    });
});
