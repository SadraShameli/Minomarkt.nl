import { asValue } from '@medusajs/framework/awilix';
import type { MedusaContainer } from '@medusajs/framework/types';
import {
    ContainerRegistrationKeys,
    createMedusaContainer,
    Modules,
} from '@medusajs/framework/utils';
import {
    createStep,
    createWorkflow,
    StepResponse,
    type WorkflowData,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';
import { ShopEvent } from '@minomarkt/shared/events';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { DISH_MODULE } from '../../../src/modules/dish/index.ts';
import { PACKAGES_MODULE } from '../../../src/modules/packages/index.ts';
import {
    findNewRows,
    findUndoRows,
    keepPrices,
    priceAt,
    writePriceChange,
} from '../../../src/workflows/catalogue/write-price-change.ts';
import type {
    MedusaPrice,
    Offer,
    PriceRow,
} from '../../../src/workflows/catalogue/write-price-change.ts';

const NOW = new Date('2027-01-05T12:00:00.000Z');

function day(number: number): Date {
    return new Date(Date.UTC(2027, 0, number, 12));
}

function makePrice(priceCents: number, ...offers: Offer[]): MedusaPrice {
    return { offers, priceCents };
}

function makeRow(values: Partial<PriceRow> = {}): PriceRow {
    return {
        price_cents: 1000,
        offer_cents: null,
        valid_from: day(1),
        valid_to: null,
        created_at: values.valid_from ?? day(1),
        ...values,
    };
}

const PLANNED: Offer = { from: day(10), offerCents: 800, to: day(20) };

const PLANNED_ROW = makeRow({
    offer_cents: 800,
    valid_from: day(10),
    valid_to: day(20),
    created_at: day(2),
});

function follow(
    history: readonly PriceRow[],
    price: MedusaPrice,
    now: Date,
): PriceRow[] {
    return [
        ...history,
        ...findNewRows(history, price, now).map((row) => ({
            ...row,
            created_at: now,
        })),
    ];
}

describe('new rows in the price history', () => {
    it('is one for the first price and one for each other price', () => {
        const first = findNewRows([], makePrice(1000), NOW);
        expect(first).toEqual([
            {
                price_cents: 1000,
                offer_cents: null,
                valid_from: NOW,
                valid_to: null,
            },
        ]);
        expect(findNewRows([makeRow()], makePrice(1100), NOW)).toHaveLength(1);
    });

    it('is none when nothing differs', () => {
        expect(findNewRows([makeRow()], makePrice(1000), NOW)).toEqual([]);
    });

    it('is one with its dates for a planned offer', () => {
        const rows = findNewRows([makeRow()], makePrice(1000, PLANNED), NOW);
        expect(rows).toEqual([
            {
                price_cents: 1000,
                offer_cents: 800,
                valid_from: day(10),
                valid_to: day(20),
            },
        ]);
    });

    it.each([
        ['before it starts', 5, [PLANNED]],
        ['while it runs', 15, [PLANNED]],
        ['after it ended', 25, []],
    ])('is none for a known offer %s', (_name, number, offers) => {
        const history = [makeRow(), PLANNED_ROW];
        const price = makePrice(1000, ...offers);
        expect(findNewRows(history, price, day(number))).toEqual([]);
    });

    it('ends an offer that is stopped, before or while it runs', () => {
        for (const number of [5, 15]) {
            const history = follow(
                [makeRow(), PLANNED_ROW],
                makePrice(1000),
                day(number),
            );
            expect(history).toHaveLength(3);
            expect(priceAt(history, day(16))).toEqual({
                offerCents: null,
                priceCents: 1000,
            });
        }
    });

    it('keeps a planned offer when the normal price changes', () => {
        const history = follow(
            [makeRow(), PLANNED_ROW],
            makePrice(1200, PLANNED),
            NOW,
        );
        expect(priceAt(history, day(6))).toEqual({
            offerCents: null,
            priceCents: 1200,
        });
        expect(priceAt(history, day(15))).toEqual({
            offerCents: 800,
            priceCents: 1200,
        });
        expect(priceAt(history, day(21))).toEqual({
            offerCents: null,
            priceCents: 1200,
        });
    });
});

describe('taking a price back', () => {
    it('gives every later day the price of before', () => {
        const before = [makeRow({ price_cents: 900 }), PLANNED_ROW];
        const changed = follow(before, makePrice(100), NOW);
        const later = new Date(NOW.getTime() + 1000);
        const undone = [
            ...changed,
            ...findUndoRows(before, NOW).map((row) => ({
                ...row,
                created_at: later,
            })),
        ];
        for (const number of [5, 6, 15, 25]) {
            expect(priceAt(undone, day(number))).toEqual(
                priceAt(before, day(number)),
            );
        }
    });

    it('needs nothing for a dish that was new', () => {
        expect(findUndoRows([], NOW)).toEqual([]);
    });
});

describe('writing prices', () => {
    const emit = vi.fn();
    let amount: number;
    let rows: (PriceRow & { variant_id: string })[];
    let scope: MedusaContainer;

    beforeEach(() => {
        vi.useFakeTimers({ now: NOW, toFake: ['Date'] });
        emit.mockReset().mockResolvedValue(undefined);
        amount = 9.5;
        rows = [];
        scope = createMedusaContainer();
        scope.register({
            [ContainerRegistrationKeys.QUERY]: asValue({
                graph: async ({ entity }: { entity: string }) => ({
                    data:
                        entity === 'variant'
                            ? [
                                  {
                                      id: 'variant_1',
                                      product_id: 'prod_1',
                                      price_set: { id: 'pset_1' },
                                  },
                                  {
                                      id: 'variant_2',
                                      product_id: 'prod_2',
                                      price_set: null,
                                  },
                              ]
                            : [{ id: 'prod_1', handle: 'soup', type: null }],
                }),
            }),
            [Modules.PRICING]: asValue({
                listPrices: async () => [
                    { price_set_id: 'pset_1', amount, price_list: null },
                    {
                        price_set_id: 'pset_1',
                        amount: 1,
                        min_quantity: 10,
                        price_list: null,
                    },
                    {
                        price_set_id: 'pset_1',
                        amount: 2,
                        price_list: {
                            type: 'sale',
                            status: 'draft',
                            starts_at: null,
                            ends_at: null,
                        },
                    },
                ],
            }),
            [Modules.EVENT_BUS]: asValue({
                clearGroupedEvents: async () => {},
                emit,
                releaseGroupedEvents: async () => {},
            }),
            [PACKAGES_MODULE]: asValue({
                listPackageItems: async () => [{ package_id: 'prod_2' }],
            }),
            [DISH_MODULE]: asValue({
                listPriceChanges: async () => rows,
                createPriceChanges: async (
                    made: Omit<(typeof rows)[number], 'created_at'>[],
                ) => {
                    rows.push(
                        ...made.map((row) => ({
                            ...row,
                            created_at: new Date(),
                        })),
                    );
                },
            }),
        });
    });

    afterEach(() => {
        vi.useRealTimers();
    });

    it('leaves one row when two hooks see one change', async () => {
        const ids = ['variant_1', 'variant_2'];
        await keepPrices(scope, ids, 'group_1');
        await keepPrices(scope, ids, 'group_1');
        expect(rows).toEqual([
            expect.objectContaining({
                variant_id: 'variant_1',
                price_cents: 950,
                offer_cents: null,
            }),
        ]);
        expect(emit).toHaveBeenCalledTimes(1);
        expect(emit).toHaveBeenCalledWith({
            name: ShopEvent.DishChanged,
            data: {
                dishIds: ['prod_1'],
                packageIds: ['prod_2'],
                categoryIds: [],
            },
            metadata: { eventGroupId: 'group_1' },
        });
    });

    it('takes the price back when a later step fails', async () => {
        const fail = createStep(
            'price-test-fail',
            async (): Promise<StepResponse<null>> => {
                vi.setSystemTime(NOW.getTime() + 1000);
                throw new Error('Invented fault');
            },
        );
        const change = createWorkflow(
            'price-test-change',
            (input: WorkflowData<{ variantIds: string[] }>) => {
                writePriceChange(input);
                fail();
                return new WorkflowResponse(undefined);
            },
        );
        await keepPrices(scope, ['variant_1']);
        amount = 1.5;
        vi.setSystemTime(NOW.getTime() + 500);
        await expect(
            change(scope).run({ input: { variantIds: ['variant_1'] } }),
        ).rejects.toThrow('Invented fault');
        expect(priceAt(rows, day(6))?.priceCents).toBe(950);
        expect(priceAt(rows, new Date(NOW.getTime() + 500))?.priceCents).toBe(
            950,
        );
    });
});
