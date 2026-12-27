import { AmountPart } from '@minomarkt/shared/values/order';
import { describe, expect, it } from 'vitest';

import {
    centsPerPiece,
    orderItems,
    type PaidLine,
    paidLines,
    readPaidOrder,
} from '~/workflows/measuring/order-items';

import { amountRow, ORDER, PretendOrder } from './pretend-order';

const IDS = new Map([
    ['prod_1', '17'],
    ['prod_2', '18'],
    ['pack_1', '90'],
]);

function line(changes: Partial<PaidLine> = {}): PaidLine {
    return {
        depositCents: 0,
        dishId: 'prod_1',
        name: 'Invented toast',
        netCents: 1000,
        package: null,
        pieces: 1,
        vatCents: 83,
        ...changes,
    };
}

function copyOf(key: string, sauceCents = 200): PaidLine[] {
    const kept = {
        key,
        packageId: 'pack_1',
        name: 'Invented package',
        items: [
            { dishId: 'prod_1', pieces: 1 },
            { dishId: 'prod_2', pieces: 2 },
        ],
    };
    return [
        line({ package: kept }),
        line({
            dishId: 'prod_2',
            name: 'Invented sauce',
            netCents: sauceCents,
            package: kept,
            pieces: 2,
        }),
    ];
}

describe('the items of an order', () => {
    it('names a dish as Google knows it, and loses no cent', () => {
        const item = { googleId: '17', name: 'Invented toast' };
        expect(orderItems([line({ netCents: 2687, pieces: 3 })], IDS)).toEqual([
            { ...item, priceCents: 896, quantity: 2 },
            { ...item, priceCents: 895, quantity: 1 },
        ]);
    });

    it('puts a deposit in the price of its dish', () => {
        expect(
            orderItems([line({ depositCents: 30, pieces: 2 })], IDS),
        ).toMatchObject([{ priceCents: 515, quantity: 2 }]);
    });

    it('gives a dish that is gone the id of Medusa', () => {
        const [item] = orderItems([line({ dishId: 'prod_9' })], IDS);
        expect(item?.googleId).toBe('prod_9');
    });

    it('counts equal copies of a package as one item', () => {
        expect(orderItems([...copyOf('a'), ...copyOf('b')], IDS)).toEqual([
            {
                googleId: 'bundle_90',
                name: 'Invented package',
                priceCents: 1200,
                quantity: 2,
            },
        ]);
    });

    it('keeps copies with another price apart', () => {
        const items = orderItems([...copyOf('a'), ...copyOf('b', 300)], IDS);
        expect(items.map(({ priceCents }) => priceCents)).toEqual([1200, 1300]);
    });

    it('gives the dishes of a package that is not complete', () => {
        const items = orderItems(copyOf('a').slice(0, 1), IDS);
        expect(items.map(({ googleId }) => googleId)).toEqual(['17']);
    });
});

describe('the paid lines', () => {
    it('joins a deposit with its dish and leaves out empty lines', () => {
        const rows = [
            amountRow(),
            amountRow({ part: AmountPart.Deposit, net_cents: 50 }),
            amountRow({ line_item_id: 'line_2', amount: 0, net_cents: 0 }),
        ] as unknown as Parameters<typeof paidLines>[0];
        const lines = paidLines(rows, [
            { id: 'line_1', product_id: 'prod_1', metadata: null },
        ]);
        expect(lines).toHaveLength(1);
        expect(lines[0]).toMatchObject({
            depositCents: 50,
            dishId: 'prod_1',
            pieces: 2,
        });
    });

    it('counts the deposit in the total, and no refund', async () => {
        const order = new PretendOrder();
        order.amounts = [
            amountRow({ refunded_amount: 1, refunded_net_cents: 1075 }),
            amountRow({ part: AmountPart.Deposit, net_cents: 50 }),
            amountRow({ line_item_id: 'removed', amount: 0, net_cents: 200 }),
        ];
        const { totalCents } = await readPaidOrder(order.scope, ORDER);
        expect(totalCents).toBe(2200);
    });
});

describe('the price of one piece', () => {
    it.each([
        [1000, 3, 333],
        [2000, 3, 667],
        [101, 2, 51],
        [0, 2, 0],
    ])('is %i cents for %i pieces: %i', (cents, pieces, each) => {
        expect(centsPerPiece(cents, pieces)).toBe(each);
    });
});
