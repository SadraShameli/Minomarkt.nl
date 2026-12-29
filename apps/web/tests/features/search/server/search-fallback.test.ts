import { ListGroup } from '@minomarkt/shared/values/search';
import { beforeEach, expect, it, vi } from 'vitest';

import { searchOurselves } from '~/features/search/server/search-fallback';

const { readSearchPages, searchShop } = vi.hoisted(() => ({
    readSearchPages: vi.fn(),
    searchShop: vi.fn(),
}));

vi.mock('next-intl/server', () => ({ getLocale: () => 'nl' }));
vi.mock('~/server/content/search-pages', () => ({ readSearchPages }));
vi.mock('~/server/shop', () => ({ searchShop }));

function page(id: string, title: string) {
    return {
        address: `/${id}/`,
        group: ListGroup.Pages,
        id,
        image: null,
        summary: 'Catering voor feesten',
        text: '',
        title,
        topics: [],
    };
}

beforeEach(() => {
    readSearchPages.mockResolvedValue([
        page('about', 'Over ons'),
        page('catering', 'Catering'),
    ]);
    searchShop.mockResolvedValue({ dishIds: ['dish_1'], packageIds: [] });
});

it('puts a page with exactly the asked name before the dishes', async () => {
    const found = await searchOurselves(' catering ');
    expect(found.map(({ id }) => id)).toEqual(['catering', 'dish_1', 'about']);
});

it('leaves the dishes first for another word', async () => {
    const found = await searchOurselves('feesten');
    expect(found.map(({ id }) => id)).toEqual(['dish_1', 'catering', 'about']);
});

it('knows a name without its accents and capitals', async () => {
    readSearchPages.mockResolvedValue([page('contact', 'İletişim')]);
    for (const word of ['iletişim', 'İLETİŞİM', 'iletisim']) {
        const found = await searchOurselves(word);
        expect(found.map(({ id }) => id)).toEqual(['contact', 'dish_1']);
    }
});
