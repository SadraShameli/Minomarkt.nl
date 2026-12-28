import { MENU } from '@minomarkt/web/tests/features/menu/catalogue/examples';
import { blockOf, openPage } from '@minomarkt/web/tests/views/page';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { menuSettings } from '~/blocks/menu-book/menu-settings';
import { readMenuSections } from '~/blocks/menu-book/sections';
import { cardCategories } from '~/features/menu/card/card-data';

const { readMenu, readPageById, readPageLinks } = vi.hoisted(() => ({
    readMenu: vi.fn(),
    readPageById: vi.fn(),
    readPageLinks: vi.fn(),
}));

vi.mock('~/server/content/page-links', () => ({ readPageLinks }));
vi.mock('~/server/content/pages', () => ({ readPageById }));
vi.mock('~/server/shop', () => ({ readMenu }));
vi.mock(
    '~/features/menu/card',
    async () => import('~/features/menu/card/menu-sections'),
);

const BOOK = blockOf('menu-book', {
    categories: [{ category: 'nagerechten' }],
    selectionMode: 'manual',
});

function showPage(...blocks: ReturnType<typeof blockOf>[]): void {
    readPageById.mockResolvedValue(openPage({ address: '/menu/', blocks }));
}

beforeEach(() => {
    readMenu.mockResolvedValue(MENU);
    readPageLinks.mockResolvedValue({
        menu: { address: '/menu/', id: '4', name: 'Menu' },
    });
    showPage(blockOf('shop-hero'), BOOK);
});

describe('the parts of the menu in the header', () => {
    it('are the same as on the card, with their place', async () => {
        expect(await readMenuSections()).toEqual(
            cardCategories(MENU, menuSettings(BOOK), 'nl').map(
                ({ anchor, name }) => ({
                    address: `/menu/#${anchor}`,
                    name,
                    photo: null,
                }),
            ),
        );
        expect(readPageById).toHaveBeenCalledWith('4');
    });

    it.each([
        ['a menu page', () => readPageLinks.mockResolvedValue({ menu: null })],
        ['one menu card', () => showPage()],
        ['only one menu card', () => showPage(BOOK, { ...BOOK, id: 'second' })],
        [
            'an answer of the shop',
            () => readMenu.mockResolvedValue({ code: 'busy', values: {} }),
        ],
        [
            'an open page',
            () =>
                readPageById.mockResolvedValue({
                    ...openPage(),
                    needsPassword: true,
                }),
        ],
    ])('are not there without %s', async (_name, change) => {
        change();
        expect(await readMenuSections()).toEqual([]);
    });
});
