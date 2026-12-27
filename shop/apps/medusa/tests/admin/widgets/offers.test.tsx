import type { AdminPriceList } from '@medusajs/framework/types';
import { fireEvent, screen, within } from '@testing-library/react';
import { expect, it } from 'vitest';

import OfferCheck from '../../../src/admin/widgets/offer-check.tsx';
import OfferHistory from '../../../src/admin/widgets/offer-history.tsx';
import type { OfferForOwner } from '../../../src/workflows/catalogue/offer-shapes.ts';
import { showWithShop } from '../components/coupons/show.tsx';

const LIST = { id: 'plist_1' } as AdminPriceList;

const OFFER: OfferForOwner = {
    dish: { id: 'prod_1', name: 'Verzonnen schotel' },
    endsAt: null,
    id: 'price_1',
    listId: 'plist_1',
    listName: 'Winteractie',
    offerCents: 800,
    otherDishes: [],
    priceCents: 1000,
    savedState: 'seen_1',
    startsAt: null,
    state: 'running',
    wasCents: 950,
    whyNoWasPrice: null,
};

const PRICES = Array.from({ length: 7 }, (_, index) => ({
    from: `2027-01-0${7 - index}T10:00:00.000Z`,
    id: `pricechg_${7 - index}`,
    offerCents: index === 0 ? 800 : null,
    priceCents: 1000 + index,
    to: index === 0 ? '2027-02-01T10:00:00.000Z' : null,
}));

function showOffers(...changes: Partial<OfferForOwner>[]) {
    return showWithShop(<OfferCheck data={LIST} />, () => ({
        offers: changes.map((change, index) => ({
            ...OFFER,
            id: `price_${index}`,
            ...change,
        })),
    }));
}

async function cellsOf(dish: string): Promise<(string | null)[]> {
    const row = (await screen.findByText(dish)).closest('tr');
    if (row === null) {
        throw new Error(`${dish} stands in no row`);
    }
    return within(row)
        .getAllByRole('cell')
        .map(({ textContent }) => textContent?.replace(/\s/g, ' ') ?? null);
}

it('shows price, offer, saving and what customers see', async () => {
    const asked = showOffers({});
    expect(await cellsOf('Verzonnen schotel')).toEqual([
        'Verzonnen schotel',
        '€10,00',
        '€8,00',
        '€2,00',
        '€9,50',
    ]);
    expect(asked[0]?.address).toBe('/admin/shop/offers?list=plist_1');
    expect(
        screen
            .getByRole('link', { name: 'Verzonnen schotel' })
            .getAttribute('href'),
    ).toBe('/products/prod_1');
    expect(screen.getByText('offerList.refused')).toBeDefined();
});

it.each<[string, Partial<OfferForOwner>, string]>([
    [
        'a new dish',
        { wasCents: null, whyNoWasPrice: 'too_new' },
        'offerList.noWas.too_new',
    ],
    [
        'a dish that was as cheap',
        { wasCents: null, whyNoWasPrice: 'not_cheaper' },
        'offerList.noWas.not_cheaper',
    ],
    ['an offer that is over', { state: 'ended' }, 'offerList.over'],
])('says why there is no old price at %s', async (_name, change, text) => {
    showOffers(change);
    expect((await cellsOf('Verzonnen schotel')).at(-1)).toBe(text);
});

it('names a missing price, and no saving below zero', async () => {
    showOffers(
        { dish: { id: 'prod_2', name: 'Zonder prijs' }, priceCents: null },
        { dish: { id: 'prod_3', name: 'Goedkoper' }, priceCents: 700 },
    );
    expect((await cellsOf('Zonder prijs')).slice(1, 4)).toEqual([
        'offerList.noPrice',
        '€8,00',
        'offerList.noSaving',
    ]);
    expect((await cellsOf('Goedkoper'))[3]).toBe('offerList.noSaving');
});

it('says that a list is empty', async () => {
    showOffers();
    expect(await screen.findByText('offerList.empty')).toBeDefined();
});

it.each([OfferCheck, OfferHistory])('says that reading failed', async (Widget) => {
    showWithShop(<Widget data={LIST} />, () =>
        Response.json({}, { status: 500 }),
    );
    expect(await screen.findByText('form.failed')).toBeDefined();
});

it('shows the newest prices, and all of them when asked', async () => {
    const asked = showWithShop(<OfferHistory data={LIST} />, () => ({
        dishes: [{ dish: OFFER.dish, prices: PRICES }],
    }));
    const dish = await screen.findByRole('region', {
        name: 'Verzonnen schotel',
    });
    expect(asked[0]?.address).toBe('/admin/shop/price-history?list=plist_1');
    const lines = within(dish).getAllByRole('listitem');
    expect(lines).toHaveLength(5);
    expect(lines[0]?.textContent).toBe(
        'priceHistory.offerpriceHistory.fromTo',
    );
    expect(lines[1]?.textContent).toBe('priceHistory.pricepriceHistory.from');
    fireEvent.click(screen.getByRole('button', { name: 'priceHistory.all' }));
    expect(within(dish).getAllByRole('listitem')).toHaveLength(7);
});
