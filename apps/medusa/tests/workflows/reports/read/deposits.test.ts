import { ProblemCode } from '@minomarkt/shared/problems';
import { OrderingSettings } from '@minomarkt/shared/settings/ordering';
import {
    AmountPart,
    AmountRowKind,
    DepositMode,
} from '@minomarkt/shared/values/order';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { readProblem } from '~/lib/problem';
import {
    type DepositQuestion,
    readDeposits,
} from '~/workflows/reports/read/deposits';

import { figuresOf, NAMES_WHAT_COUNTS, rowsOf } from './blocks.ts';
import { DAY, pretendShop, tablesOf } from './pretend-shop.ts';

const { readMedusaPrices, readSettings } = vi.hoisted(() => ({
    readMedusaPrices: vi.fn(),
    readSettings: vi.fn(),
}));

vi.mock('~/modules/system/settings/read', () => ({
    readSettings,
}));
vi.mock('~/workflows/catalogue/write-price-change', () => ({
    readMedusaPrices,
}));

const NOW = new Date('2027-01-09T13:30:00.000Z');
const TODAY = { from: DAY, to: DAY };
const Deposit = AmountPart.Deposit;

const CATEGORIES = [
    { id: 'cat_drinks', handle: 'dranken', name: 'Dranken' },
    { id: 'cat_pizza', handle: 'pizza', name: 'Pizza' },
];

const product = (id: string, title: string, categoryId: string) => ({
    id,
    title,
    handle: id,
    type: null,
    categories: [{ id: categoryId }],
    variants: [{ id: `${id}_own_stock` }, { id: `${id}_variant` }],
});

const PRODUCTS = [
    product('cola', 'Cola', 'cat_drinks'),
    product('ayran', 'Ayran', 'cat_drinks'),
    product('new_drink', 'Nieuw drankje', 'cat_drinks'),
    product('pizza', 'Pizza', 'cat_pizza'),
    { ...product('feast', 'Feest', 'cat_pizza'), type: { value: 'pakket' } },
    product('statiegeld', 'Statiegeld', 'cat_drinks'),
];

const detail = (product_id: string, deposit_cents: number) => ({
    product_id,
    deposit_cents,
});

const SHOP = pretendShop(
    {
        DishDetails: [
            detail('cola', 15),
            detail('new_drink', 25),
            detail('ayran', 0),
        ],
        DishChoiceGroups: [{ product_id: 'cola' }, { product_id: 'cola' }],
        DishChoices: PRODUCTS.map(({ id }) => ({
            product_id: id,
            variant_id: `${id}_own_stock`,
        })),
        AmountRows:
            tablesOf([
                {
                    number: 1,
                    rows: [
                        { kind: AmountRowKind.Sale, cents: 40, part: Deposit },
                        { kind: AmountRowKind.Sale, cents: 1234 },
                        {
                            kind: AmountRowKind.Refund,
                            cents: -15,
                            part: Deposit,
                        },
                        {
                            kind: AmountRowKind.Refund,
                            cents: -25,
                            part: Deposit,
                            bookedOn: '2027-01-10',
                        },
                    ],
                },
            ]).AmountRows ?? [],
    },
    ({ entity }) => (entity === 'product' ? PRODUCTS : CATEGORIES),
);

function report(question: Partial<DepositQuestion> = {}) {
    return readDeposits(
        SHOP,
        { category: null, period: null, ...question },
        NOW,
    );
}

function useMode(depositMode: DepositMode): void {
    readSettings.mockResolvedValue(OrderingSettings.parse({ depositMode }));
}

beforeEach(() => {
    useMode(DepositMode.Included);
    readMedusaPrices.mockReset().mockResolvedValue(
        new Map([
            ['cola_variant', { offers: [], priceCents: 250 }],
            [
                'ayran_variant',
                {
                    offers: [{ from: null, offerCents: 150, to: null }],
                    priceCents: 200,
                },
            ],
            ['pizza_variant', { offers: [], priceCents: 1234 }],
        ]),
    );
});

describe('the deposits report', () => {
    it('shows price, deposit, the rest and the choice groups', async () => {
        expect(rowsOf(await report(), 'Gerechten met statiegeld')).toEqual([
            ['Cola', 250, 15, 235, 2],
            ['Nieuw drankje', null, 25, null, 0],
        ]);
    });

    it('counts per amount and per category', async () => {
        const all = await report();
        expect(rowsOf(all, 'Gerechten per bedrag')).toEqual([
            [15, 1],
            [25, 1],
        ]);
        expect(rowsOf(all, 'Per categorie')).toEqual([
            ['Dranken', 2, 1],
            ['Pizza', 0, 1],
        ]);
    });

    it('still lists the dishes when the deposit is off', async () => {
        useMode(DepositMode.Off);
        const all = await report();
        expect(figuresOf(all, 'Instelling')).toEqual({
            Statiegeld: 'Uit',
            'Gerechten met statiegeld': 2,
        });
        expect(rowsOf(all, 'Gerechten met statiegeld')).toHaveLength(2);
    });

    it.each(['dranken', 'cat_drinks', 'Dranken'])(
        'lists the dishes without one in %s',
        async (category) => {
            const drinks = await report({ category });
            expect(drinks.title).toBe('Statiegeld · Dranken');
            expect(figuresOf(drinks, 'Instelling')).toMatchObject({
                'Gerechten zonder statiegeld': 1,
            });
            expect(rowsOf(drinks, 'Gerechten zonder statiegeld')).toEqual([
                ['Ayran', 150, 0, 150, 0],
            ]);
        },
    );

    it('refuses a category that does not exist', async () => {
        const fault = await report({ category: 'soep' }).catch(
            (error: unknown) => readProblem(error),
        );
        expect(fault).toMatchObject({ code: ProblemCode.NotFound });
    });

    it('adds up what was sold and given back in a period', async () => {
        const today = await report({ period: TODAY });
        expect(figuresOf(today, 'Verkocht op boekdag: 9 jan 2027')).toEqual({
            'Statiegeld verkocht': 40,
            'Statiegeld teruggegeven': 15,
            'Btw over statiegeld': 0,
        });
        for (const named of NAMES_WHAT_COUNTS) {
            expect(today.contents).toMatch(named);
        }
    });
});
