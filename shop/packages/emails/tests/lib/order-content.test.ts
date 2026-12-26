import { describe, expect, it } from 'vitest';

import { MessageKind } from '@minomarkt/shared/values/message-kinds';
import { OrderState, PayState, WayToPay } from '@minomarkt/shared/values/order';

import { orderContent, type Row } from '../../src/lib/order-content.ts';
import { MESSAGES } from '../../src/registry.ts';
import {
    amountsOf,
    DISCOUNT_LINES,
    inventLine,
    inventOrder,
    inventShopOrder,
    PART_REFUNDED_LINES,
    PLAIN_LINES,
} from '../../src/samples/orders.ts';
import { shop } from '../shop.ts';

function valueOf(rows: readonly Row[], label: string): string | undefined {
    return rows.find((row) => row.label === label)?.value.replace('\u00A0', ' ');
}

describe('the order in a mail', () => {
    it('says what must be paid at pickup', () => {
        const { totals } = orderContent(
            inventOrder({
                method: null,
                openCents: 2830,
                paidAt: null,
                payState: PayState.ToPay,
                way: WayToPay.Cash,
            }),
            shop,
        );
        expect(valueOf(totals, 'Te betalen bij afhalen')).toBe('€ 28,30');
        expect(valueOf(totals, 'Betaalmethode')).toBe('Contant bij afhalen');
    });

    it('says what is open after a change of a paid order', () => {
        const { totals } = orderContent(
            inventOrder({ openCents: 1370, payState: PayState.Paid }),
            shop,
        );
        expect(valueOf(totals, 'Nog te betalen')).toBe('€ 13,70');
    });

    it('shows a package once, with its dishes, price and saving', () => {
        const { rows } = orderContent(
            inventOrder({ lines: DISCOUNT_LINES }),
            shop,
        );
        expect(rows).toHaveLength(2);
        expect(rows[0]).toMatchObject({
            amount: '€\u00A013,00',
            dishes: [{ inPackage: true }, { inPackage: true }],
            name: 'Pakket Voorbeeld',
            saving: '€\u00A03,00',
        });
    });

    it('counts the discounts from the subtotal to the total', () => {
        const { totals } = orderContent(
            inventOrder({ lines: DISCOUNT_LINES }),
            shop,
        );
        expect(valueOf(totals, 'Subtotaal')).toBe('€ 33,00');
        expect(valueOf(totals, 'Kortingscode PROEF10')).toBe('€ -1,30');
        expect(valueOf(totals, 'Mino Punten')).toBe('€ -1,20');
        expect(valueOf(totals, 'Totaal')).toBe('€ 30,50');
        expect(valueOf(totals, 'Inclusief 9% btw')).toBeDefined();
        expect(valueOf(totals, 'Inclusief 21% btw')).toBeDefined();
    });

    it('shows a separate deposit in the totals', () => {
        const { facts, totals } = orderContent(inventOrder(), shop);
        expect(valueOf(totals, 'Statiegeld')).toBe('€ 0,30');
        expect(valueOf(facts, 'Inbegrepen statiegeld')).toBeUndefined();
    });

    it('shows an included deposit as a fact', () => {
        const lines = PLAIN_LINES.slice(0, 1);
        const amounts = { ...amountsOf(lines), depositCents: 15 };
        const { facts, totals } = orderContent(
            inventOrder({ amounts, lines }),
            shop,
        );
        expect(valueOf(facts, 'Inbegrepen statiegeld')).toBe('€ 0,15');
        expect(valueOf(totals, 'Statiegeld')).toBeUndefined();
    });

    it('shows the old and the new amount of a refunded dish', () => {
        const { facts, rows, totals } = orderContent(
            inventOrder({ lines: PART_REFUNDED_LINES }),
            shop,
        );
        expect(rows[0]).toMatchObject({
            amount: { now: '€\u00A011,50', was: '€\u00A023,00' },
            pieces: { now: '1', was: '2' },
        });
        expect(rows[1]).toMatchObject({ amount: { was: null } });
        expect(valueOf(facts, 'Terugbetaald bedrag')).toBe('€ 11,50');
        expect(valueOf(totals, 'Terugbetaald')).toBe('€ -11,50');
    });

    it('shows a dish that no longer exists by its name and price', () => {
        const gone = inventLine({
            id: 'weg',
            name: 'Oud gerecht',
            pieceCents: 700,
            pieces: 1,
            details: { address: null, dishId: null, productNumber: null },
        });
        const { rows } = orderContent(inventOrder({ lines: [gone] }), shop);
        expect(rows[0]).toMatchObject({
            amount: { now: '€\u00A07,00' },
            name: 'Oud gerecht',
            photo: null,
        });
    });

    it('shows a guest no points', () => {
        const { facts } = orderContent(inventOrder({ points: null }), shop);
        expect(facts.filter(({ label }) => label.includes('unten'))).toEqual(
            [],
        );
    });

    it('shows a customer the points only after the pickup', () => {
        const points = {
            earned: 28,
            expected: 0,
            givenBack: 0,
            spent: 0,
            takenOff: 0,
        };
        const earned = (state: OrderState) =>
            valueOf(
                orderContent(inventOrder({ points, state }), shop).facts,
                'Bijgeschreven Mino Punten',
            );
        expect(earned(OrderState.Received)).toBeUndefined();
        expect(earned(OrderState.PickedUp)).toBe('28');
    });

    it('shows the text of a dish only when the order is paid', () => {
        const noteOf = (payState: PayState) => {
            const { rows } = orderContent(
                inventOrder({ lines: DISCOUNT_LINES, payState }),
                shop,
            );
            const last = rows.at(-1);
            return last && 'mailNote' in last ? last.mailNote : null;
        };
        expect(noteOf(PayState.Paid)).not.toBe('');
        expect(noteOf(PayState.ToPay)).toBe('');
    });

    it('gives the shop the source, payment and product numbers', () => {
        const { address, facts, rows } = orderContent(inventShopOrder(), shop);
        expect(address).toBe(
            'https://dashboard.example.test/orders/order_1042',
        );
        expect(valueOf(facts, 'Bestelbron')).toBe('Zoekmachine');
        expect(valueOf(facts, 'Betalingsnummer')).toBe('tr_voorbeeld');
        expect(rows[0]).toMatchObject({ name: 'Pizza Voorbeeld (#V-pizza)' });
    });

    it('never puts a note of staff in the mail', () => {
        const order = inventShopOrder();
        const [note] = order.notes;
        const secret = 'Alleen voor de keuken';
        const { note: shown } = orderContent(
            {
                ...order,
                notes: note
                    ? [note, { ...note, fromCustomer: false, text: secret }]
                    : [],
            },
            shop,
        );
        expect(shown).toBe('Graag zonder ui.');
    });
});

describe('when a message is still useful', () => {
    const now = new Date('2027-01-09T15:00:00.000Z');
    const present = (state: OrderState, pickupStartsAt: string) => ({
        now,
        order: { pickupStartsAt: new Date(pickupStartsAt), state },
    });

    it('drops a reminder after the pickup moment', () => {
        const reminder = MESSAGES.find(MessageKind.OrderReminder);
        const values = { order: inventOrder() };
        const isUseful = (state: OrderState, startsAt: string) =>
            reminder.isStillUseful(values, present(state, startsAt));
        const later = '2027-01-09T17:00:00.000Z';
        expect(isUseful(OrderState.Received, later)).toBe(true);
        expect(isUseful(OrderState.PickedUp, later)).toBe(false);
        expect(isUseful(OrderState.Ready, '2027-01-09T14:59:00.000Z')).toBe(
            false,
        );
    });

    it('drops a link that has expired', () => {
        const link = MESSAGES.find(MessageKind.SignInLink);
        const isUseful = (expiresAt: string) =>
            link.isStillUseful(
                { address: '/account/link/open?code=voorbeeld', expiresAt },
                { now, order: null },
            );
        expect(isUseful('2027-01-09T15:01:00.000Z')).toBe(true);
        expect(isUseful('2027-01-09T15:00:00.000Z')).toBe(false);
    });
});
