import type { MedusaContainer } from '@medusajs/framework/types';
import { AmountPart, OrderState } from '@minomarkt/shared/values/order';
import { describe, expect, it } from 'vitest';

import { ORDERS_MODULE } from '../../../src/modules/orders/index.ts';
import { readSalesRanks } from '../../../src/workflows/search/sales-rank.ts';

const NOW = new Date('2027-04-10T10:30:00.000Z');
const RECENTLY = new Date('2027-04-01T16:00:00.000Z');

interface Line {
    readonly dishId: string | null;
    readonly pieces: number;
    readonly copy?: { key: string; packageId: string | null };
    readonly part?: AmountPart;
}

interface Order {
    readonly lines: readonly Line[];
    readonly placedAt?: Date;
    readonly state?: OrderState;
}

interface RecordFilter {
    readonly id: { $gt: string };
    readonly placed_at: { $gte: Date };
    readonly state: readonly OrderState[];
}

interface AmountFilter {
    readonly amount: { $gt: number };
    readonly order_id: readonly string[];
    readonly part: AmountPart;
}

function idOf(number: number): string {
    return String(number).padStart(6, '0');
}

function makeScope(orders: readonly Order[]): MedusaContainer {
    const records = orders.map((order, index) => ({
        id: `ordrec_${idOf(index)}`,
        order_id: `order_${idOf(index)}`,
        placed_at: order.placedAt ?? RECENTLY,
        state: order.state ?? OrderState.PickedUp,
    }));
    const rows = orders.flatMap((order, index) =>
        order.lines.map((line, place) => ({
            amount: line.pieces,
            line_item_id: `line_${index}_${place}`,
            order_id: `order_${idOf(index)}`,
            part: line.part ?? AmountPart.Goods,
            line,
        })),
    );
    const service = {
        listOrderRecords: async (
            { id, placed_at, state }: RecordFilter,
            { take }: { take: number },
        ) =>
            records
                .filter(
                    (record) =>
                        record.id > id.$gt &&
                        record.placed_at >= placed_at.$gte &&
                        state.includes(record.state),
                )
                .slice(0, take),
        listOrderLineAmounts: async (wanted: AmountFilter) =>
            rows.filter(
                (row) =>
                    row.amount > wanted.amount.$gt &&
                    row.part === wanted.part &&
                    wanted.order_id.includes(row.order_id),
            ),
    };
    const query = {
        graph: async ({ filters }: { filters: { id: string[] } }) => ({
            data: rows
                .filter((row) => filters.id.includes(row.line_item_id))
                .map(({ line, line_item_id }) => ({
                    id: line_item_id,
                    product_id: line.dishId,
                    metadata: line.copy
                        ? { choices: [], package: line.copy }
                        : null,
                })),
        }),
    };
    return {
        resolve: (name: string) => (name === ORDERS_MODULE ? service : query),
    } as unknown as MedusaContainer;
}

function sale(dishId: string, pieces: number): Order {
    return { lines: [{ dishId, pieces }] };
}

async function ranksOf(
    ...orders: Order[]
): Promise<Record<string, number>> {
    return Object.fromEntries(await readSalesRanks(makeScope(orders), NOW));
}

describe('the sales rank', () => {
    it('gives equal numbers the same rank and skips the next one', async () => {
        await expect(
            ranksOf(
                sale('soup', 2),
                sale('pizza', 5),
                sale('wrap', 3),
                sale('soup', 1),
                sale('salad', 1),
            ),
        ).resolves.toEqual({ pizza: 1, soup: 2, wrap: 2, salad: 4 });
    });

    it('gives nothing without sales', async () => {
        await expect(ranksOf()).resolves.toEqual({});
    });

    it.each([
        OrderState.Received,
        OrderState.Preparing,
        OrderState.Ready,
        OrderState.PickedUp,
    ])('counts an order that is %s', async (state) => {
        await expect(
            ranksOf({ ...sale('soup', 1), state }),
        ).resolves.toEqual({ soup: 1 });
    });

    it.each([
        OrderState.WaitingForPayment,
        OrderState.PaymentExpired,
        OrderState.CancelRequested,
        OrderState.Cancelled,
        OrderState.NotPickedUp,
    ])('leaves out an order that is %s', async (state) => {
        await expect(
            ranksOf({ ...sale('soup', 9), state }, sale('wrap', 1)),
        ).resolves.toEqual({ wrap: 1 });
    });

    it('counts a package once per copy, and its dishes too', async () => {
        const first = { key: 'copy_1', packageId: 'feast' };
        const second = { key: 'copy_2', packageId: 'feast' };
        await expect(
            ranksOf(
                {
                    lines: [
                        { dishId: 'pizza', pieces: 4, copy: first },
                        { dishId: 'soup', pieces: 1, copy: first },
                        { dishId: 'pizza', pieces: 4, copy: second },
                        { dishId: 'soup', pieces: 1, copy: second },
                    ],
                },
                sale('wrap', 3),
            ),
        ).resolves.toEqual({ pizza: 1, wrap: 2, feast: 3, soup: 3 });
    });

    it('counts the same copy key in two orders twice', async () => {
        const copy = { key: 'copy_1', packageId: 'feast' };
        const order = { lines: [{ dishId: 'pizza', pieces: 1, copy }] };
        await expect(
            ranksOf(order, order, sale('wrap', 1)),
        ).resolves.toEqual({ feast: 1, pizza: 1, wrap: 3 });
    });

    it('leaves out deposits and what is no longer in the shop', async () => {
        const gone = { key: 'copy_1', packageId: null };
        await expect(
            ranksOf({
                lines: [
                    { dishId: 'cola', pieces: 1 },
                    {
                        dishId: 'deposit',
                        pieces: 1,
                        part: AmountPart.Deposit,
                    },
                    { dishId: null, pieces: 7, copy: gone },
                    { dishId: 'soup', pieces: 0 },
                ],
            }),
        ).resolves.toEqual({ cola: 1 });
    });

    it('starts 90 days ago at the same time on the Dutch clock', async () => {
        await expect(
            ranksOf(
                {
                    ...sale('inside', 1),
                    placedAt: new Date('2027-01-10T11:30:00.000Z'),
                },
                {
                    ...sale('outside', 1),
                    placedAt: new Date('2027-01-10T11:29:59.999Z'),
                },
            ),
        ).resolves.toEqual({ inside: 1 });
    });

    it('reads more orders than fit in one turn', async () => {
        const many = Array.from({ length: 401 }, () => sale('soup', 1));
        await expect(ranksOf(...many, sale('pizza', 400))).resolves.toEqual({
            soup: 1,
            pizza: 2,
        });
    });
});
