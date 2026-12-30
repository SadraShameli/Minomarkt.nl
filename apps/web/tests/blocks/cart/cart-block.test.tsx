import { sampleDish, samplePackage } from '@minomarkt/web/tests/sample-dish';
import { render } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { Cart } from '~/blocks/cart/cart';
import { queryKeys } from '~/lib/query/query-keys';
import { BlockPlace, type BlocksView } from '~/views/types';

const { CartScreen, HandOver, Packages, content, shop } = vi.hoisted(() => ({
    CartScreen: vi.fn(() => null),
    HandOver: vi.fn(({ children }: { children: ReactNode }) => children),
    Packages: vi.fn(() => null),
    content: { readPage: vi.fn(), readPageLinks: vi.fn() },
    shop: { readMenu: vi.fn(), readSettings: vi.fn() },
}));

vi.mock('~/blocks/bundle/bundle', async () => ({
    shownPackages: (_: unknown, packages: unknown) => packages,
}));
vi.mock('~/blocks/product-selection/product-selection', () => ({
    shownDishes: (ids: string[], dishes: { id: string }[]) =>
        dishes.filter(({ id }) => ids.includes(id)),
}));
vi.mock('~/components/messages/passed-messages', () => ({
    PassedMessages: () => null,
}));
vi.mock('~/components/part-messages', () => ({
    PartMessages: ({ children }: { children: ReactNode }) => children,
}));
vi.mock('~/features/account/server/own', () => ({
    readOwnCustomer: () => Promise.resolve({ customer: { id: 'cus_1' } }),
}));
vi.mock('~/features/account/server/session-place', () => ({
    SessionPlace: () => null,
}));
vi.mock('~/features/cart/page/on-demand', () => ({ CartScreen }));
vi.mock('~/features/cart/server/cart-cookie', () => ({
    readToldCoupons: () => Promise.resolve(['WELKOM']),
}));
vi.mock('~/features/cart/server/load-cart', () => ({
    loadCart: () => Promise.resolve({ kept: null, problem: null }),
}));
vi.mock('~/features/menu', () => ({ PackageRow: Packages }));
vi.mock('~/features/offers', () => ({
    OffersStrip: () => null,
    StripLook: {},
}));
vi.mock('~/lib/query/hand-over', () => ({ HandOver }));
vi.mock('~/server/content/page-links', () => content);
vi.mock('~/server/content/pages', () => content);
vi.mock('~/server/shop', () => shop);
vi.mock('~/views/parts/read-trail', () => ({
    readPageBreadcrumb: () => Promise.resolve({ links: [] }),
    trailOf: () => [],
}));

const Blocks: BlocksView = ({ blocks }) =>
    blocks.map(({ blockType }) => blockType).join(',');

const CART = { blockType: 'cart', id: 'cart' };

async function show(own: object = {}, others: object[] = []) {
    const block = { ...CART, ...own };
    const view = await Cart({
        Blocks,
        block,
        page: {
            address: '/winkelmandje/',
            blocks: [block, ...others.map((one) => ({ ...CART, ...one }))],
            id: 'page',
            text: null,
            title: 'Winkelmandje',
        },
        place: BlockPlace.Whole,
        searchParams: Promise.resolve({}),
    });
    return render(view).container.textContent;
}

function shown() {
    return (CartScreen.mock.lastCall as unknown as [object] | undefined)?.[0];
}

beforeEach(() => {
    content.readPage.mockResolvedValue({
        blocks: [{ blockType: 'home', dishes: ['wrap'], id: 'home' }],
        needsPassword: false,
    });
    content.readPageLinks.mockResolvedValue({ order: null, contact: null });
    shop.readMenu.mockResolvedValue({
        dishes: [sampleDish('wrap'), sampleDish('pizza')],
        packages: [samplePackage()],
    });
    shop.readSettings.mockResolvedValue({ code: 'busy', values: {} });
});

afterEach(() => {
    vi.clearAllMocks();
});

describe('the block Cart', () => {
    it('gives the page the texts of the owner', async () => {
        await show({
            showsExtras: false,
            text: 'Klopt alles?',
            title: 'Jouw mandje',
        });
        expect(shown()).toMatchObject({
            introduction: 'Klopt alles?',
            orderUrl: '/producten/',
            showsExtras: false,
            title: 'Jouw mandje',
            toldCoupons: ['WELKOM'],
        });
    });

    it('hands the cart of the page over to the browser', async () => {
        await show();
        expect(HandOver.mock.lastCall?.[0]).toMatchObject({
            answers: [
                {
                    answer: { kept: null, problem: null },
                    queryKey: queryKeys.cart('nl'),
                },
            ],
        });
    });

    it('works with empty fields', async () => {
        await show();
        expect(shown()).toMatchObject({
            customerId: 'cus_1',
            introduction: '',
            showsExtras: true,
            title: 'Winkelmandje',
        });
    });

    it('passes the favourites of the home page', async () => {
        await show();
        expect(shown()).toMatchObject({ favourites: [{ id: 'wrap' }] });
    });

    it('shows the packages and the other blocks of the page', async () => {
        const text = await show({}, [
            { blockType: 'bundle', id: 'packages' },
            { blockType: 'accordion', id: 'questions' },
        ]);
        expect(Packages).toHaveBeenCalledOnce();
        expect(text).toBe('accordion');
    });
});
