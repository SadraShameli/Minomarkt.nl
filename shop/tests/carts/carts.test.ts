import { AmountRowKind } from '@minomarkt/shared/values/order';
import { describe, expect, it } from 'vitest';

import {
    EXAMPLE_CARTS,
    EXAMPLE_ORDERS,
    cartOf,
    expectedRates,
    inOneOrder,
    newAmounts,
    newChange,
    newRefund,
    newRows,
} from './index.ts';
import { ExampleKind } from './schema.ts';

const LAST_NUMBER = 115;

const refunds = EXAMPLE_ORDERS.filter(
    (order) => order.kind === ExampleKind.Refund,
);
const changes = EXAMPLE_ORDERS.filter(
    (order) => order.kind === ExampleKind.Change,
);
const vatDays = EXAMPLE_ORDERS.filter(
    (order) => order.kind === ExampleKind.VatDay,
).flatMap(({ number, items, expected }) =>
    expected.map((day) => ({ number, items, ...day })),
);

describe('the example carts', () => {
    it('have every number from 1 to 115 once', () => {
        const numbers = [...EXAMPLE_CARTS, ...EXAMPLE_ORDERS]
            .map(({ number }) => number)
            .toSorted((a, b) => a - b);
        expect(numbers).toEqual(
            Array.from({ length: LAST_NUMBER }, (_, index) => index + 1),
        );
    });

    it.each(EXAMPLE_CARTS)('cart $number: $proves', (cart) => {
        expect(newAmounts(cart)).toEqual(inOneOrder(cart.expected));
    });

    it.each(EXAMPLE_CARTS)('cart $number, per rate: $proves', (cart) => {
        expect(newRows(AmountRowKind.Sale, cart)).toEqual(
            expectedRates(cart, cart.expected),
        );
    });
});

describe('the example orders', () => {
    it.each(refunds)('refund $number: $proves', (refund) => {
        expect(newRefund(refund)).toEqual(refund.expected);
    });

    it.each(changes)('change $number: $proves', (change) => {
        const { amounts, rows, differenceCents } = change.expected;
        expect(newChange(change)).toEqual({
            amounts: inOneOrder(amounts),
            rows,
            differenceCents,
        });
    });

    it.each(vatDays)('order $number with $vatDay: $vatRate', (example) => {
        const basket = { ...cartOf(1), items: example.items };
        expect(newAmounts(basket, example.vatRate)).toEqual(
            inOneOrder(example.amounts),
        );
        expect(newRows(AmountRowKind.Sale, basket, example.vatRate)).toEqual(
            example.rows,
        );
    });
});
