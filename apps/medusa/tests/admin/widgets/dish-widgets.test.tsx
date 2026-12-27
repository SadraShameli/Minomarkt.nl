import type { AdminProduct } from '@medusajs/framework/types';
import { matching } from '@minomarkt/medusa/tests/matching';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import type { ComponentType } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import DishOffer from '~/admin/widgets/dish-offer';
import DishPreorder from '~/admin/widgets/dish-preorder';
import DishPriceVat from '~/admin/widgets/dish-price-vat';
import DishStockAvailability from '~/admin/widgets/dish-stock-availability';
import DishVisibility from '~/admin/widgets/dish-visibility';
import { PRODUCT_STATUS } from '~/workflows/catalogue/product-status';

import {
    DISH_ID,
    inventDish,
    inventOffer,
    PRODUCT,
} from '../components/catalogue/invent-dish.ts';
import { showWithShop } from '../components/coupons/show.tsx';

const { prompt } = vi.hoisted(() => ({ prompt: vi.fn() }));

vi.mock(import('@medusajs/ui'), async (importOriginal) => ({
    ...(await importOriginal()),
    usePrompt: () => prompt,
}));

const DISH = `/admin/shop/dishes/${DISH_ID}`;
const AVAILABILITY = '/admin/shop/availability';
const OFFERS = '/admin/shop/offers';

const ITEM = {
    id: DISH_ID,
    kind: 'dish',
    name: 'Verzonnen soep',
    offBy: null,
    offSince: null,
    offUntil: null,
    place: null,
    state: 'on',
    stock: null,
};

interface Shown {
    readonly dish?: ReturnType<typeof inventDish>;
    readonly item?: Partial<Record<keyof typeof ITEM, string>>;
    readonly offers?: readonly ReturnType<typeof inventOffer>[];
    readonly product?: AdminProduct;
    readonly refusal?: unknown;
    readonly role?: 'owner' | 'staff';
}

function show(
    Widget: ComponentType<{ data: AdminProduct }>,
    {
        dish = inventDish(),
        item = {},
        offers = [],
        product = PRODUCT,
        refusal,
        role,
    }: Shown = {},
) {
    return showWithShop(
        <Widget data={product} />,
        (address, { method = 'GET' }) => {
            if (method !== 'GET') {
                return refusal === undefined
                    ? {}
                    : Response.json(refusal, { status: 400 });
            }
            if (address.startsWith(AVAILABILITY)) {
                return {
                    deliveryUrl: 'https://bezorgen.example.test/',
                    found: [{ ...ITEM, ...item }],
                    off: [],
                };
            }
            return address.startsWith(OFFERS) ? { offers } : dish;
        },
        role,
    );
}

function field(name: string): Promise<HTMLInputElement> {
    return screen.findByLabelText<HTMLInputElement>(
        `catalogue:fields.${name}.label`,
    );
}

async function type(name: string, value: string): Promise<void> {
    fireEvent.change(await field(name), { target: { value } });
}

async function press(name: string): Promise<void> {
    fireEvent.click(await screen.findByRole('button', { name }));
}

beforeEach(() => {
    prompt.mockReset();
});

describe('the widgets at a dish', () => {
    it('are not shown at a package', () => {
        const asked = show(DishPriceVat, {
            product: {
                ...PRODUCT,
                type: { id: 'type_1', value: 'pakket' },
            } as AdminProduct,
        });
        expect(screen.queryByText('dish.price.title')).toBeNull();
        expect(asked).toEqual([]);
    });

    it('ask nothing for staff', async () => {
        const asked = show(DishPriceVat, { role: 'staff' });
        await waitFor(() =>
            expect(screen.queryByText('dish.price.title')).toBeNull(),
        );
        expect(asked).toEqual([]);
    });
});

describe('the price of a dish', () => {
    it('sends only what was changed, with the version', async () => {
        const asked = show(DishPriceVat);
        await type('price_cents', '10.25');
        await press('form.save');
        await waitFor(() =>
            expect(asked).toContainEqual({
                address: DISH,
                body: {
                    change: { price_cents: 1025 },
                    version: 'version_1',
                },
                method: 'POST',
            }),
        );
    });
});

describe('showing a dish', () => {
    it('plans a draft and offers its preview', async () => {
        show(DishVisibility);
        expect(await field('details.publish_at')).toBeDefined();
        expect(
            screen.getByRole('button', { name: 'preview.open' }),
        ).toBeDefined();
    });

    it('has no planned moment once it is on the site', async () => {
        show(DishVisibility, {
            dish: inventDish({ dish: { status: PRODUCT_STATUS.Published } }),
        });
        await field('details.position');
        expect(
            screen.queryByLabelText(
                'catalogue:fields.details.publish_at.label',
            ),
        ).toBeNull();
    });
});

describe('a preorder', () => {
    const details = {
        order_until: '2027-02-01T10:00:00.000Z',
        preorder_day: '2027-02-02',
    };

    it('warns when there is no number', async () => {
        show(DishPreorder, { dish: inventDish({ details }) });
        expect(await screen.findByText('dish.preorder.noNumber')).toBeDefined();
    });

    it('does not warn with a number', async () => {
        show(DishPreorder, {
            dish: inventDish({ details, stock: { free: 20, number: 20 } }),
        });
        await field('details.preorder_day');
        expect(screen.queryByText('dish.preorder.noNumber')).toBeNull();
    });

    it('marks the last time to order when it is missing', async () => {
        show(DishPreorder, {
            refusal: {
                code: 'details_missing',
                values: {
                    fields: [
                        { fault: 'required', field: 'details.order_until' },
                    ],
                },
            },
        });
        await type('details.preorder_day', '2027-02-02');
        await press('form.save');
        await waitFor(async () =>
            expect(
                (await field('details.order_until')).getAttribute(
                    'aria-invalid',
                ),
            ).toBe('true'),
        );
        expect((await field('details.preorder_day')).value).toBe('2027-02-02');
    });
});

describe('the stock of a dish', () => {
    it('is saved at its own address', async () => {
        const asked = show(DishStockAvailability, {
            dish: inventDish({ stock: { free: 20, number: 20 } }),
        });
        await type('number', '12');
        await press('form.save');
        await waitFor(() =>
            expect(asked).toContainEqual({
                address: `${DISH}/stock`,
                body: {
                    number: 12,
                    seen_number: 20,
                    version: 'version_1',
                },
                method: 'POST',
            }),
        );
    });

    it('says that there are too few', async () => {
        show(DishStockAvailability, {
            dish: inventDish({ stock: { free: -1, held: 0, number: -1 } }),
        });
        expect(await screen.findByText('dish.stock.short')).toBeDefined();
    });

    it('is switched off with the state that was seen', async () => {
        const asked = show(DishStockAvailability);
        await press('dish.stock.actions.off_until_tomorrow');
        await waitFor(() =>
            expect(asked).toContainEqual({
                address: AVAILABILITY,
                body: {
                    id: DISH_ID,
                    seen: 'on',
                    wanted: 'off_until_tomorrow',
                },
                method: 'POST',
            }),
        );
    });

    it('points at the delivery service while the dish is off', async () => {
        show(DishStockAvailability, {
            item: { offSince: '2027-01-09T12:00:00.000Z', state: 'off' },
        });
        expect(
            (
                await screen.findByRole('link', {
                    name: 'dish.stock.openDelivery',
                })
            ).getAttribute('href'),
        ).toBe('https://bezorgen.example.test/');
    });
});

describe('the offer of a dish', () => {
    it('is made with a price in cents', async () => {
        const asked = show(DishOffer);
        await press('dish.offer.new');
        await type('offer.price_cents', '7.5');
        await press('form.save');
        await waitFor(() =>
            expect(asked).toContainEqual({
                address: OFFERS,
                body: {
                    dish_id: DISH_ID,
                    ends_at: null,
                    price_cents: 750,
                    starts_at: null,
                },
                method: 'POST',
            }),
        );
    });

    it('needs a normal price first', async () => {
        show(DishOffer, { dish: inventDish({ dish: { price_cents: null } }) });
        expect(await screen.findByText('dish.offer.priceFirst')).toBeDefined();
        expect(
            screen.queryByRole('button', { name: 'dish.offer.new' }),
        ).toBeNull();
    });

    it('says why there is no old price, and hides what is over', async () => {
        show(DishOffer, {
            offers: [
                inventOffer({ wasCents: null, whyNoWasPrice: 'too_new' }),
                inventOffer({ id: 'price_2', state: 'ended' }),
            ],
        });
        expect(
            await screen.findByText('offerList.noWas.too_new'),
        ).toBeDefined();
        expect(screen.queryByText('dish.offer.states.ended')).toBeNull();
    });

    it('keeps the days of a shared offer in its list', async () => {
        show(DishOffer, {
            offers: [
                inventOffer({
                    otherDishes: [{ id: 'prod_2', name: 'Ander gerecht' }],
                }),
            ],
        });
        expect(
            (
                await screen.findByRole('link', {
                    name: 'dish.offer.openList',
                })
            ).getAttribute('href'),
        ).toBe('/price-lists/plist_1');
        await press('dish.offer.change');
        await field('offer.price_cents');
        expect(
            screen.queryByLabelText('catalogue:fields.offer.starts_at.label'),
        ).toBeNull();
    });

    it('sends which offer was seen when it changes', async () => {
        const asked = show(DishOffer, { offers: [inventOffer()] });
        await press('dish.offer.change');
        await type('offer.price_cents', '7');
        await press('form.save');
        await waitFor(() =>
            expect(asked).toContainEqual(
                expect.objectContaining({
                    address: `${OFFERS}/price_1`,
                    body: matching(
                        expect.objectContaining({
                            price_cents: 700,
                            seen: 'seen_1',
                        }),
                    ),
                    method: 'POST',
                }),
            ),
        );
    });

    it('stops only after a yes', async () => {
        const asked = show(DishOffer, { offers: [inventOffer()] });
        prompt.mockResolvedValueOnce(false).mockResolvedValueOnce(true);
        await press('dish.offer.stop');
        await waitFor(() => expect(prompt).toHaveBeenCalledTimes(1));
        expect(asked.some(({ method }) => method === 'DELETE')).toBe(false);
        await press('dish.offer.stop');
        await waitFor(() =>
            expect(asked).toContainEqual({
                address: `${OFFERS}/price_1`,
                body: {},
                method: 'DELETE',
            }),
        );
    });
});
