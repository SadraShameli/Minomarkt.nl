import { render } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { SCREEN_BLOCKS } from '~/content/utilities/screen-blocks';
import { ScreenView } from '~/views/screen/screen-view';
import type { BlockProps } from '~/views/types';

import { blockOf, NO_SEARCH, openPage } from '../page';

const { Shown } = vi.hoisted(() => ({
    Shown: ({ block, place }: BlockProps) => `${block.blockType} ${place}`,
}));

vi.mock('~/blocks/menu-board/menu-board', () => ({ MenuBoard: Shown }));
vi.mock('~/blocks/product-overview/product-overview', () => ({
    ProductOverview: Shown,
}));
vi.mock('~/blocks/welcome-offer/welcome-offer', () => ({
    WelcomeOffer: Shown,
}));
vi.mock('~/views/render-blocks', () => ({ Blocks: () => null }));

const WITH_OWN_ROUTE = new Set(['account-dashboard', 'cart', 'checkout']);

describe('a page with a block that fills it', () => {
    it.each(SCREEN_BLOCKS.filter((slug) => !WITH_OWN_ROUTE.has(slug)))(
        'gives %s the whole page, at its anchor',
        (slug) => {
            const page = openPage({
                blocks: [blockOf('counter'), blockOf(slug, { anchor: 'hier' })],
            });
            render(<ScreenView page={page} searchParams={NO_SEARCH} />);
            expect(document.querySelector('#hier')?.textContent).toBe(
                `${slug} whole`,
            );
        },
    );
});
