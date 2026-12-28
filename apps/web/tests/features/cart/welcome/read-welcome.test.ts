import type { SiteSettings } from '@minomarkt/shared/shapes/site-settings';
import { EXAMPLE_SETTINGS } from '@minomarkt/web/tests/features/order/example-settings';
import { sampleDish } from '@minomarkt/web/tests/sample-dish';
import { blockOf, openPage } from '@minomarkt/web/tests/views/page';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { readWelcome } from '~/features/cart/welcome/read-welcome';

const { content, shop } = vi.hoisted(() => ({
    content: { readPage: vi.fn(), readPageLinks: vi.fn() },
    shop: { readMenu: vi.fn(), readSettings: vi.fn(), readStatus: vi.fn() },
}));

vi.mock('~/environment', () => ({ environment: {} }));
vi.mock('~/server/content/articles', () => ({ readArticles: vi.fn() }));
vi.mock('~/server/content/page-links', () => content);
vi.mock('~/server/content/pages', () => content);
vi.mock('~/server/content/quotes-and-logos', () => ({ readQuotes: vi.fn() }));
vi.mock('~/server/shop', () => shop);
vi.mock('~/views/parts/read-trail', () => ({
    readPageBreadcrumb: async () => ({ links: [] }),
    trailOf: () => [],
}));

const OFFER: SiteSettings['welcome'] = {
    amountCents: null,
    code: 'WELKOM10',
    enabled: true,
    endsOn: null,
    minimumCents: 1500,
    percentHundredths: 1000,
};
const BLOCK = blockOf('welcome-offer', {
    benefits: [{ text: 'Geen servicekosten' }, { text: ' ' }, { text: null }],
    text: 'Bestel direct.',
    title: '',
});
const PAGE = openPage({ blocks: [BLOCK], id: '9', title: 'Welkom' });

function sell(welcome: SiteSettings['welcome']): void {
    shop.readSettings.mockResolvedValue({ ...EXAMPLE_SETTINGS, welcome });
}

beforeEach(() => {
    vi.resetAllMocks();
    content.readPage.mockResolvedValue(null);
    content.readPageLinks.mockResolvedValue({ menu: null, welcome: null });
    shop.readMenu.mockResolvedValue({
        categories: [],
        dishes: Array.from({ length: 8 }, (_, place) =>
            sampleDish(`dish_${place}`),
        ),
        packages: [],
        terms: [],
    });
    sell(OFFER);
});

describe('the welcome page', () => {
    it('has a usual title and only the benefits with a text', async () => {
        const welcome = await readWelcome(BLOCK, PAGE);
        expect(welcome).toMatchObject({
            benefits: {
                items: ['Geen servicekosten'],
                title: 'Welkom bij Mino',
            },
            facts: null,
            favourites: null,
            order: { url: '/menu/' },
            steps: { items: [] },
        });
    });

    it('remembers the offer on the chosen page only', async () => {
        expect((await readWelcome(BLOCK, PAGE))?.remembers).toBe(true);
        content.readPageLinks.mockResolvedValue({
            menu: null,
            welcome: { address: '/welkom/', id: '4', name: 'Welkom' },
        });
        expect((await readWelcome(BLOCK, PAGE))?.remembers).toBe(false);
    });

    it('shows no offer that is off', async () => {
        sell({ enabled: false });
        expect(await readWelcome(BLOCK, PAGE)).toMatchObject({
            offer: null,
            remembers: false,
        });
    });

    it('takes at most six dishes and the steps of the home page', async () => {
        content.readPage.mockResolvedValue(
            openPage({
                blocks: [
                    blockOf('home', {
                        steps: {
                            first: { text: 'Uit de oven', title: 'Kies' },
                            isShown: true,
                            second: { text: null, title: null },
                            third: { text: null, title: null },
                            title: 'Zo werkt het',
                        },
                    }),
                ],
            }),
        );
        const selection = blockOf('product-selection', {
            button: null,
            dishes: Array.from({ length: 8 }, (_, place) => `dish_${place}`),
            title: 'Probeer deze',
        });
        const other = blockOf('accordion');
        const welcome = await readWelcome(BLOCK, {
            ...PAGE,
            blocks: [selection, BLOCK, other],
        });
        expect(welcome?.favourites?.dishes).toHaveLength(6);
        expect(welcome?.steps).toMatchObject({
            items: [{ text: 'Uit de oven', title: 'Kies' }],
            title: 'Zo werkt het',
        });
        expect(welcome?.rest).toEqual([other]);
    });
});
