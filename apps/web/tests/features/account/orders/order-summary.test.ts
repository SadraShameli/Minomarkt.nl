import type { OrderView } from '@minomarkt/shared/shapes/order';
import { Locale } from '@minomarkt/shared/values/locale';
import { ORDER_EXAMPLES } from '@minomarkt/web/tests/features/order/order-examples';
import { orderWordsIn } from '@minomarkt/web/tests/features/order/order-words-in';
import { translatorIn } from '@minomarkt/web/tests/translator-in';
import { describe, expect, it } from 'vitest';

import { OrderStepToTake } from '~/features/account/orders/order-step';
import {
    piecesText,
    stateLabel,
    stepToTake,
} from '~/features/account/orders/order-summary';
import { OrderRow } from '~/features/order/order-kinds';

const around = {
    ...orderWordsIn(Locale.Dutch),
    isSignedIn: true,
    phone: '020 000 1042',
    pointsAreOn: true,
    ways: { confirmsByMail: true, confirmsBySms: false },
};

function exampleOf(row: OrderRow): OrderView {
    const example = ORDER_EXAMPLES.find((entry) => entry.row === row);
    if (example === undefined) {
        throw new Error(`No example of row ${row}`);
    }
    return example.view;
}

describe('an order in short', () => {
    it.each([
        [OrderRow.PaymentFailed, OrderStepToTake.Pay],
        [OrderRow.ExpiredStillFree, OrderStepToTake.Pay],
        [OrderRow.ReceivedToPayInShop, OrderStepToTake.Follow],
        [OrderRow.Preparing, OrderStepToTake.Follow],
        [OrderRow.PickedUp, OrderStepToTake.Again],
    ])('of row %i offers %s', (row, step) => {
        expect(stepToTake(exampleOf(row))).toBe(step);
    });

    it.each([
        [OrderRow.Preparing, 'In voorbereiding'],
        [OrderRow.PickedUp, 'Opgehaald'],
        [OrderRow.PaymentFailed, 'Betaling niet gelukt'],
        [OrderRow.PaidAfterTime, 'Betaling ontvangen'],
    ])('of row %i is called %s', (row, label) => {
        expect(stateLabel(exampleOf(row), around)).toBe(label);
    });

    it('counts the pieces', () => {
        const t = translatorIn(Locale.Dutch, 'account');
        expect(piecesText(t, exampleOf(OrderRow.PickedUp))).toBe('2 producten');
    });
});
