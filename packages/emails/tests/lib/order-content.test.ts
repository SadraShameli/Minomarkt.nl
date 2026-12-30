import { orderContent, type Row } from '@minomarkt/emails/lib/order-content';
import { MESSAGES } from '@minomarkt/emails/registry';
import {
    amountsOf,
    DISCOUNT_LINES,
    inventLine,
    inventOrder,
    inventShopOrder,
    PART_REFUNDED_LINES,
    PLAIN_LINES,
} from '@minomarkt/emails/samples/orders';
import { DEFAULT_LOCALE, LOCALES } from '@minomarkt/shared/values/locale';
import { MessageKind } from '@minomarkt/shared/values/message-kinds';
import {
    OrderState,
    PayMethod,
    PayState,
    WayToPay,
} from '@minomarkt/shared/values/order';
import { describe, expect, it } from 'vitest';

import { shop } from '../shop.ts';

function valueOf(rows: readonly Row[], label: string): string | undefined {
    return rows
        .find((row) => row.label === label)
        ?.value.replace('\u00A0', ' ');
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
        expect(valueOf(totals, 'Te betalen bij afhalen')).toBe('€28,30');
        expect(valueOf(totals, 'Betaalmethode')).toBe('Contant bij afhalen');
    });

    it('names the way that was really paid with, also after cash was chosen', () => {
        const { totals } = orderContent(
            inventOrder({ method: PayMethod.GooglePay, way: WayToPay.Cash }),
            shop,
        );
        expect(valueOf(totals, 'Betaalmethode')).toBe('Google Pay');
    });

    it('says what is open after a change of a paid order', () => {
        const { totals } = orderContent(
            inventOrder({ openCents: 1370, payState: PayState.Paid }),
            shop,
        );
        expect(valueOf(totals, 'Nog te betalen')).toBe('€13,70');
    });

    it('says what the shop still has to pay back', () => {
        const label = 'Je krijgt nog terug';
        const order = inventOrder({ openCents: -550, owedCents: 550 });
        const { totals } = orderContent(order, shop);
        expect(valueOf(totals, label)).toBe('€5,50');
        expect(
            valueOf(orderContent(inventOrder(), shop).totals, label),
        ).toBeUndefined();
    });

    it('shows a package once, with its dishes, price and saving', () => {
        const { rows } = orderContent(
            inventOrder({ lines: DISCOUNT_LINES }),
            shop,
        );
        expect(rows).toHaveLength(2);
        expect(rows[0]).toMatchObject({
            amount: '€13,00',
            dishes: [{ inPackage: true }, { inPackage: true }],
            name: 'Pakket Voorbeeld',
            saving: '€3,00',
        });
    });

    it('counts the discounts from the subtotal to the total', () => {
        const { totals } = orderContent(
            inventOrder({ lines: DISCOUNT_LINES }),
            shop,
        );
        expect(valueOf(totals, 'Subtotaal')).toBe('€33,00');
        expect(valueOf(totals, 'Korting')).toBe('-€2,50');
        expect(valueOf(totals, 'Totaal')).toBe('€30,50');
        expect(totals.find(({ isTotal }) => isTotal)?.details).toBe(
            '(inclusief €0,87 BTW 9%, €3,47 BTW 21%)',
        );
    });

    it('names the package discount that went to a loose dish', () => {
        const [burger, fries, plate] = DISCOUNT_LINES;
        const loose = inventLine({
            id: 'soep',
            name: 'Soep Voorbeeld',
            pieces: 1,
            pieceCents: 1000,
            discounts: { packageCents: 370 },
        });
        const lines = [burger, fries, plate, loose].filter(
            (line) => line !== undefined,
        );
        const { totals } = orderContent(inventOrder({ lines }), shop);
        expect(valueOf(totals, 'Subtotaal')).toBe('€43,00');
        expect(valueOf(totals, 'Pakketkorting')).toBe('-€3,70');
        expect(valueOf(totals, 'Korting')).toBe('-€2,50');
        expect(valueOf(totals, 'Totaal')).toBe('€36,80');
    });

    it('counts what was refunded on a dish that was taken off', () => {
        const [amounts] = inventLine({
            id: 'spies',
            name: 'Lamsspies',
            pieces: 1,
            pieceCents: 200,
        }).amounts;
        if (amounts === undefined) {
            throw new Error('The dish has no amounts');
        }
        const dish = inventLine({
            id: 'schotel',
            name: 'Schotel',
            pieces: 1,
            pieceCents: 1200,
        });
        const refunded = { ...dish.refunded, netCents: 300, vatCents: 25 };
        const removed = {
            id: 'spies',
            name: 'Lamsspies',
            amounts: [amounts],
            refunded: amounts,
        };
        const { totals } = orderContent(
            inventOrder({
                amounts: amountsOf([dish, { ...dish, amounts: [amounts] }]),
                lines: [{ ...dish, refunded }],
                removedDishes: [removed],
            }),
            shop,
        );
        expect(valueOf(totals, 'Subtotaal')).toBe('€12,00');
        expect(valueOf(totals, 'Lamsspies (van de bestelling gehaald)')).toBe(
            '€2,00',
        );
        expect(valueOf(totals, 'Terugbetalen')).toBe('-€5,00');
        expect(totals.find(({ isTotal }) => isTotal)).toMatchObject({
            details: '(inclusief €0,74 BTW 9%)',
            value: '€9,00',
        });
    });

    it('keeps an earlier refund apart from the one the mail is about', () => {
        const [dish] = PLAIN_LINES;
        if (dish === undefined) {
            throw new Error('There is no dish');
        }
        const refunded = { ...dish.refunded, netCents: 800 };
        const order = inventOrder({ lines: [{ ...dish, refunded }] });
        const { facts, totals } = orderContent(
            order,
            shop,
            DEFAULT_LOCALE,
            500,
        );
        expect(valueOf(facts, 'Terugbetaald bedrag')).toBeUndefined();
        expect(valueOf(totals, 'Eerder terugbetaald')).toBe('-€5,00');
        expect(valueOf(totals, 'Terugbetalen')).toBe('-€3,00');
        expect(valueOf(totals, 'Totaal')).toBe('€15,00');
    });

    it('shows a separate deposit in the totals', () => {
        const { facts, totals } = orderContent(inventOrder(), shop);
        expect(valueOf(totals, 'Statiegeld')).toBe('€0,30');
        expect(valueOf(facts, 'Inbegrepen statiegeld')).toBeUndefined();
    });

    it('shows an included deposit as a fact', () => {
        const lines = PLAIN_LINES.slice(0, 1);
        const amounts = { ...amountsOf(lines), depositCents: 15 };
        const { facts, totals } = orderContent(
            inventOrder({ amounts, lines }),
            shop,
        );
        expect(valueOf(facts, 'Inbegrepen statiegeld')).toBe('€0,15');
        expect(valueOf(totals, 'Statiegeld')).toBeUndefined();
    });

    it('shows what was refunded in the pieces, the totals and the VAT', () => {
        const { facts, rows, totals } = orderContent(
            inventOrder({ lines: PART_REFUNDED_LINES }),
            shop,
        );
        expect(rows[0]).toMatchObject({
            amount: '€23,00',
            pieces: { now: '1', was: '2' },
        });
        expect(rows[1]).toMatchObject({ pieces: { was: null } });
        expect(valueOf(facts, 'Terugbetaald bedrag')).toBe('€11,50');
        expect(valueOf(totals, 'Terugbetalen')).toBe('-€11,50');
        expect(totals.find(({ isTotal }) => isTotal)).toMatchObject({
            details: '(inclusief €1,36 BTW 9%)',
            value: '€16,80',
            was: '€28,30',
        });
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
            amount: '€7,00',
            name: 'Oud gerecht',
            photo: null,
        });
    });

    it('names the group of each choice', () => {
        const { rows } = orderContent(inventOrder(), shop);
        expect(rows[0]).toMatchObject({
            choices: ['Bodem: Dikke bodem', 'Extra: Champignons'],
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
        expect(valueOf(facts, 'Transactiereferentie')).toBe('tr_voorbeeld');
        expect(rows[0]).toMatchObject({ name: 'Pizza Voorbeeld (#V-pizza)' });
    });

    it('separates staff notes from the customer note in shop mail', () => {
        const order = inventShopOrder();
        const [note] = order.notes;
        const secret = 'Alleen voor de keuken';
        const { facts, note: shown } = orderContent(
            {
                ...order,
                notes: note
                    ? [note, { ...note, fromCustomer: false, text: secret }]
                    : [],
            },
            shop,
        );
        expect(shown).toBe('Graag zonder ui.');
        expect(valueOf(facts, 'Notities winkel')).toBe(secret);
    });
});

describe('the order in another language', () => {
    it('writes labels, dates and amounts in that language', () => {
        const { address, card, facts, totals } = orderContent(
            inventOrder({ lines: DISCOUNT_LINES }),
            shop,
            'en',
        );
        expect(address).toMatch(/^https:\/\/example\.test\/en\//);
        expect(valueOf(card, 'Your pickup time')).toBe(
            'Saturday 9 January 2027 · 18:00–18:15',
        );
        expect(valueOf(facts, 'Order status')).toBe('Received');
        expect(valueOf(totals, 'Subtotal')).toBe('€33.00');
        expect(totals.find(({ isTotal }) => isTotal)?.details).toBe(
            '(including €0.87 VAT 9%, €3.47 VAT 21%)',
        );
    });

    it.each(LOCALES)('has a name for every state in %s', (locale) => {
        const names = Object.values(OrderState).map(
            (state) =>
                orderContent(inventOrder({ state }), shop, locale).facts[4]
                    ?.value,
        );
        expect(new Set(names).size).toBe(Object.values(OrderState).length);
        expect(names.join(' ')).not.toMatch(/states\.|_/);
    });

    it('calls paying with cash by its name in that language', () => {
        const { totals } = orderContent(
            inventOrder({ method: null, openCents: 2830, way: WayToPay.Cash }),
            shop,
            'de',
        );
        expect(valueOf(totals, 'Zahlungsart')).toBe('Bar bei Abholung');
        expect(valueOf(totals, 'Bei Abholung zu zahlen')).toBe('€28,30');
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
