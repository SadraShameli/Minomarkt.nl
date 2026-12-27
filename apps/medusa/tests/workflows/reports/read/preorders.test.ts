import { makeDish } from '@minomarkt/medusa/tests/workflows/menu/examples';
import type { Dish } from '@minomarkt/shared/shapes/catalogue';
import { DishAvailability } from '@minomarkt/shared/values/catalogue';
import { OrderState } from '@minomarkt/shared/values/order';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { readPreorders } from '~/workflows/reports/read/preorders';

import { rowsOf, textOf, titlesOf } from './blocks.ts';
import { type PretendOrder, pretendShop, tablesOf } from './pretend-shop.ts';

const { readCatalogue } = vi.hoisted(() => ({ readCatalogue: vi.fn() }));

vi.mock('~/workflows/menu/read-catalogue', () => ({
    readCatalogue,
}));

const NOW = new Date('2027-01-09T13:30:00.000Z');
const FEAST = '2027-01-12';

function preorderDish(
    id: string,
    day: string,
    values: Partial<Dish> = {},
): Dish {
    return makeDish(id, {
        availability: DishAvailability.PreorderOpen,
        preorder: { day, orderUntil: '2027-01-10T19:00:00.000Z' },
        ...values,
    });
}

function order(
    number: number,
    pieces: number,
    values: Partial<PretendOrder> & { readonly refunded?: number } = {},
): PretendOrder {
    const { refunded = 0, ...rest } = values;
    return {
        number,
        bookings: [{ day: FEAST }],
        dishes: [{ name: 'Lam', pieces, refunded, lineId: `lam_${number}` }],
        ...rest,
    };
}

function report(orders: readonly PretendOrder[] = []) {
    const items = orders.flatMap(({ dishes }) =>
        (dishes ?? []).map(({ lineId }) => ({
            id: lineId,
            product_id: 'lam',
        })),
    );
    return readPreorders(
        pretendShop(tablesOf(orders), () => items),
        NOW,
    );
}

beforeEach(() => {
    readCatalogue.mockReset().mockResolvedValue({
        dishes: [preorderDish('lam', FEAST, { stock: 4 })],
    });
});

describe('the preorders report', () => {
    it('takes refunded pieces off', async () => {
        const preorders = await report([
            order(1, 3, { refunded: 1 }),
            order(2, 2, { state: OrderState.Preparing }),
        ]);
        expect(rowsOf(preorders, 'Afhalen 12 jan 2027')).toEqual([
            ['lam', 4, 4, '10 jan 2027, 20:00', 4, 'Te bestellen'],
        ]);
    });

    it('counts a picked up order, but not as still to prepare', async () => {
        const preorders = await report([
            order(1, 3),
            order(2, 2, { state: OrderState.PickedUp }),
            order(3, 1, { state: OrderState.Ready }),
        ]);
        const [row] = rowsOf(preorders, 'Afhalen 12 jan 2027');
        expect(row?.slice(1, 3)).toEqual([6, 3]);
    });

    it('leaves out cancelled orders and other days', async () => {
        const preorders = await report([
            order(1, 3, { state: OrderState.Cancelled }),
            order(2, 2, { bookings: [{ day: '2027-01-11' }] }),
            order(3, 1, {
                received: false,
                state: OrderState.WaitingForPayment,
            }),
            order(4, 2, { state: OrderState.CancelRequested }),
        ]);
        const [row] = rowsOf(preorders, 'Afhalen 12 jan 2027');
        expect(row?.slice(1, 3)).toEqual([0, 0]);
    });

    it('shows each day from today with its state', async () => {
        readCatalogue.mockResolvedValue({
            dishes: [
                makeDish('soep'),
                preorderDish('past', '2027-01-08'),
                preorderDish('taart', FEAST, {
                    availability: DishAvailability.PreorderFull,
                    stock: 0,
                }),
                preorderDish('lam', FEAST, {
                    availability: DishAvailability.PreorderClosed,
                }),
                preorderDish('brood', '2027-01-09'),
            ],
        });
        const preorders = await report();
        expect(titlesOf(preorders)).toEqual([
            'Afhalen 9 jan 2027',
            'Afhalen 12 jan 2027',
        ]);
        expect(
            rowsOf(preorders, 'Afhalen 12 jan 2027').map((row) => [
                row[0],
                row[4],
                row[5],
            ]),
        ).toEqual([
            ['lam', 'Onbeperkt', 'Bestellen is gesloten'],
            ['taart', 0, 'Uitverkocht'],
        ]);
        expect(preorders.dateName).toBe(
            'Afhaaldag: 9 jan 2027 t/m 12 jan 2027',
        );
    });

    it('says so when nothing can be ordered ahead', async () => {
        readCatalogue.mockResolvedValue({ dishes: [makeDish('soep')] });
        expect(textOf(await report(), 'Voorbestellingen')).toBe(
            'Er zijn geen gerechten om voor te bestellen.',
        );
    });
});
