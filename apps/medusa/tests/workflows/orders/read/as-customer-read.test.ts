import { translatedScope } from '@minomarkt/medusa/tests/workflows/menu/translated-scope';
import {
    inventLine,
    inventOrder,
    inventReceipt,
    SOUP,
} from '@minomarkt/print/tests/samples';
import { Locale } from '@minomarkt/shared/values/locale';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { CHOICES_MODULE } from '~/modules/choices/index';
import { ORDERS_MODULE } from '~/modules/orders/index';
import {
    asCustomerRead,
    receiptAsCustomerRead,
} from '~/workflows/orders/read/as-customer-read';

const { readCustomerOrder } = vi.hoisted(() => ({
    readCustomerOrder: vi.fn(),
}));

vi.mock('~/workflows/orders/read/customer-order', () => ({
    readCustomerOrder,
}));

const CHOICE = {
    choiceId: 'large',
    groupId: 'size',
    groupTitle: 'Formaat',
    label: 'Groot',
    priceCents: 150,
};
const KEPT = {
    choices: [{ choiceId: 'large', groupTitle: 'Boyut', label: 'Büyük' }],
    name: 'Mercimek çorbası',
    packageName: null,
};

const kept = inventLine('Linzensoep', SOUP.amounts, {
    choices: [CHOICE],
    dishId: 'soup',
    id: 'line_kept',
});
const added = inventLine('Limonade', SOUP.amounts, {
    dishId: 'lemonade',
    id: 'line_added',
});
const order = inventOrder([kept, added]);

function scopeIn(language: Locale) {
    return translatedScope(
        Locale.Turkish,
        {
            lemonade: { title: 'Limonata' },
            soup: { title: 'Later changed' },
            bundle_a: { title: 'Bir' },
            bundle_b: { title: 'İki' },
        },
        {
            [CHOICES_MODULE]: { listDishChoices: async () => [] },
            [ORDERS_MODULE]: {
                listOrderRecords: async () => [
                    { language, order_id: 'order_1' },
                ],
            },
        },
        {
            order: [
                {
                    id: 'order_1',
                    items: [
                        {
                            id: 'line_kept',
                            metadata: { words: KEPT },
                            product_id: 'soup',
                        },
                        {
                            id: 'line_added',
                            metadata: { position: 1 },
                            product_id: 'lemonade',
                        },
                    ],
                },
            ],
        },
    );
}

beforeEach(() => {
    readCustomerOrder.mockResolvedValue(order);
});

describe('an order as the customer read it', () => {
    it('has the kept words, and those of today for a later line', async () => {
        const shown = await asCustomerRead(
            scopeIn(Locale.Turkish),
            'order_1',
            order,
            Locale.Turkish,
        );
        expect(shown.lines).toMatchObject([
            {
                choices: [{ ...CHOICE, groupTitle: 'Boyut', label: 'Büyük' }],
                name: 'Mercimek çorbası',
            },
            { name: 'Limonata' },
        ]);
        expect(shown.amounts).toBe(order.amounts);
    });

    it('is Dutch on a Dutch page, whatever language it was ordered in', async () => {
        expect(
            await asCustomerRead(
                scopeIn(Locale.Turkish),
                'order_1',
                order,
                Locale.Dutch,
            ),
        ).toBe(order);
    });

    it('has the names of today on a page in another language', async () => {
        const removedDishes = [
            {
                amounts: kept.amounts,
                id: 'line_kept',
                name: 'Linzensoep',
                refunded: kept.refunded,
            },
        ];
        const shown = await asCustomerRead(
            scopeIn(Locale.Dutch),
            'order_1',
            { ...order, removedDishes },
            Locale.Turkish,
        );
        expect(shown.lines.map(({ name }) => name)).toEqual([
            'Later changed',
            'Limonata',
        ]);
        expect(shown.removedDishes[0]?.name).toBe('Later changed');
    });

    it('is the same order in Dutch', async () => {
        expect(
            await asCustomerRead(
                scopeIn(Locale.Dutch),
                'order_1',
                order,
                Locale.Dutch,
            ),
        ).toBe(order);
    });
});

describe('a receipt as the customer read it', () => {
    it('uses the current language in both directions', async () => {
        const receipt = inventReceipt(order);
        const translated = await receiptAsCustomerRead(
            scopeIn(Locale.Dutch),
            'order_1',
            receipt,
            Locale.Turkish,
        );
        expect(translated.lines[1]?.name).toBe('Limonata');
        expect(
            await receiptAsCustomerRead(
                scopeIn(Locale.Turkish),
                'order_1',
                receipt,
                Locale.Dutch,
            ),
        ).toBe(receipt);
    });

    it('distinguishes identical Dutch names on a partial receipt', async () => {
        const first = { ...kept, choices: [] };
        const second = { ...added, name: first.name };
        readCustomerOrder.mockResolvedValue(inventOrder([first, second]));
        const receipt = inventReceipt(inventOrder([second]));
        const shown = await receiptAsCustomerRead(
            scopeIn(Locale.Turkish),
            'order_1',
            receipt,
            Locale.Turkish,
        );
        expect(shown.lines[0]?.name).toBe('Limonata');
    });

    it('matches old lines by choices when names repeat', async () => {
        const second = { ...added, name: kept.name };
        readCustomerOrder.mockResolvedValue(inventOrder([kept, second]));
        const receipt = inventReceipt(inventOrder([second]));
        const shown = await receiptAsCustomerRead(
            scopeIn(Locale.Turkish),
            'order_1',
            {
                ...receipt,
                lines: receipt.lines.map((line) => ({ ...line, lineId: null })),
            },
            Locale.Turkish,
        );
        expect(shown.lines[0]?.name).toBe('Limonata');
    });

    it('never guesses between identical old lines', async () => {
        const first = { ...kept, choices: [] };
        const second = { ...added, name: first.name };
        readCustomerOrder.mockResolvedValue(inventOrder([first, second]));
        const receipt = inventReceipt(inventOrder([second]));
        const shown = await receiptAsCustomerRead(
            scopeIn(Locale.Turkish),
            'order_1',
            {
                ...receipt,
                lines: receipt.lines.map((line) => ({ ...line, lineId: null })),
            },
            Locale.Turkish,
        );
        expect(shown.lines[0]?.name).toBe(second.name);
    });

    it('translates a receipt line removed after issue', async () => {
        readCustomerOrder.mockResolvedValue({
            ...order,
            lines: [added],
            removedDishes: [kept],
        });
        const shown = await receiptAsCustomerRead(
            scopeIn(Locale.Turkish),
            'order_1',
            inventReceipt(order),
            Locale.Turkish,
        );
        expect(shown.lines[0]?.name).toBe('Mercimek çorbası');
        expect(shown.lines[0]?.choices[0]?.label).toBe('Büyük');
    });

    it('splits removed totals without guessing old names', async () => {
        const removedDishes = [kept, added].map((line) => ({
            ...line,
            name: 'Soep',
        }));
        const current = inventOrder([], { removedDishes });
        const receipt = inventReceipt(current);
        const translate = (saved: typeof receipt) =>
            receiptAsCustomerRead(
                scopeIn(Locale.Dutch),
                'order_1',
                saved,
                Locale.Turkish,
                current,
            );
        expect((await translate(receipt)).removedDishes).toMatchObject([
            { name: 'Later changed', grossCents: 1090 },
            { name: 'Limonata', grossCents: 1090 },
        ]);
        const older = {
            ...receipt,
            removedDishes: [{ name: 'Soep', grossCents: 2180, sources: [] }],
        };
        expect((await translate(older)).removedDishes).toEqual(
            older.removedDishes,
        );
    });

    it('keeps discounts with their own same-named packages', async () => {
        const lines = [kept, added].map((line, index) => ({
            ...line,
            package: {
                name: 'Pakket',
                key: line.id,
                itemId: null,
                items: null,
                price: null,
                pieces: 1,
                packageId: index ? 'bundle_b' : 'bundle_a',
            },
            amounts: line.amounts.map((row) => ({ ...row, packageCents: 50 })),
        }));
        const current = inventOrder(lines);
        const receipt = inventReceipt(current);
        const shown = await receiptAsCustomerRead(
            scopeIn(Locale.Dutch),
            'order_1',
            receipt,
            Locale.Turkish,
            current,
        );
        expect(shown.packageDiscounts).toMatchObject([
            { name: 'Bir', cents: 50 },
            { name: 'İki', cents: 50 },
        ]);
        expect(shown.total).toEqual(receipt.total);
        const old = await receiptAsCustomerRead(
            scopeIn(Locale.Dutch),
            'order_1',
            {
                ...receipt,
                packageDiscounts: [{ name: 'Pakket', cents: 100, sources: [] }],
            },
            Locale.Turkish,
            current,
        );
        expect(old.packageDiscounts).toEqual([
            { name: 'Pakket', cents: 100, sources: [] },
        ]);
    });

    it('changes words only, and leaves the kept receipt alone', async () => {
        const receipt = inventReceipt(order);
        const before = structuredClone(receipt);
        const shown = await receiptAsCustomerRead(
            scopeIn(Locale.Turkish),
            'order_1',
            receipt,
            Locale.Turkish,
        );
        expect(shown.lines.map(({ name }) => name)).toEqual([
            'Mercimek çorbası',
            'Limonata',
        ]);
        expect(shown.lines[0]?.choices[0]?.label).toBe('Büyük');
        expect({ ...shown, lines: [] }).toEqual({ ...receipt, lines: [] });
        expect(receipt).toEqual(before);
    });
});
