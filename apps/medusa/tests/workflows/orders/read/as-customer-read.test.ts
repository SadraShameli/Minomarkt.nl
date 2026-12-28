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
        { lemonade: { title: 'Limonata' }, soup: { title: 'Later changed' } },
        {
            [CHOICES_MODULE]: { listDishChoices: async () => [] },
            [ORDERS_MODULE]: { listOrderRecords: async () => [{ language }] },
        },
        {
            order: [
                {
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
            await asCustomerRead(scopeIn(Locale.Dutch), 'order_1', order),
        ).toBe(order);
    });
});

describe('a receipt as the customer read it', () => {
    it('changes words only, and leaves the kept receipt alone', async () => {
        const receipt = inventReceipt(order);
        const before = structuredClone(receipt);
        const shown = await receiptAsCustomerRead(
            scopeIn(Locale.Turkish),
            'order_1',
            receipt,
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
