import {
    at,
    inventBooking,
    inventChange,
    inventFacts,
    inventPayment,
    inventRecord,
    inventRefund,
    inventTerm,
    ORDER,
} from '@minomarkt/medusa/tests/workflows/staff-orders/invent-facts';
import type { OrderForStaff } from '@minomarkt/shared/shapes/order';
import {
    OrderState,
    PaymentOutcome,
    RefundPurpose,
    RefundState,
} from '@minomarkt/shared/values/order';
import { describe, expect, it } from 'vitest';

import {
    cardOf,
    forgottenCard,
    markOf,
    messageOfCard,
    orderAlertText,
    orderScreen,
    readMark,
    writeMark,
} from '~/telegram/card';
import { toText } from '~/telegram/screen-text';
import { assembleOrder } from '~/workflows/staff-orders/read/read-order';

const BEFORE = at('16:30');
const AFTER = at('18:00');
const PERSONAL = /Anna|Voorbeeld|\+31|Zonder ui/;

function orderIn(
    state: OrderState,
    changes: Parameters<typeof inventFacts>[0] = {},
    endedAt: Date | null = null,
): OrderForStaff {
    return assembleOrder(
        inventFacts({
            notes: [
                {
                    created_at: at('10:00'),
                    deleted_at: null,
                    from_customer: true,
                    id: 'ordnote_1',
                    order_id: ORDER,
                    person: null,
                    text: 'Zonder ui',
                    updated_at: at('10:00'),
                    visible_to_customer: true,
                },
            ],
            record: inventRecord({ ended_at: endedAt, state }),
            ...changes,
        }),
    );
}

function buttonsOf(state: OrderState, now = BEFORE): string[] {
    const { rows = [] } = cardOf(orderIn(state), now);
    return rows
        .flat()
        .map((button) => ('data' in button ? button.data : button.text));
}

describe('the card of an open order', () => {
    it('says that a customer who gets no messages must be called', () => {
        const textFor = (messagesBy: OrderForStaff['messagesBy']) =>
            toText(
                cardOf(orderIn(OrderState.Received, { messagesBy }), BEFORE),
            );
        expect(textFor(null)).toContain('De klant krijgt geen berichten.');
        expect(textFor('email')).not.toContain('krijgt geen berichten');
    });

    it('names the language of a customer who does not read Dutch', () => {
        const textFor = (language: string) =>
            toText(
                cardOf(
                    orderIn(OrderState.Received, {
                        record: inventRecord({ language }),
                    }),
                    BEFORE,
                ),
            );
        expect(textFor('pl')).toContain('Taal klant: Pools');
        expect(textFor('nl')).not.toContain('Taal klant');
    });

    it('shows what the kitchen needs', () => {
        const text = toText(cardOf(orderIn(OrderState.Received), BEFORE));
        expect(text).toMatch(/^📥 Bestelling #1042 · Ontvangen\n/);
        for (const part of ['Afhalen op', 'Zonder ui', 'Anna Voorbeeld']) {
            expect(text).toContain(part);
        }
        expect(text).not.toContain('Recente activiteit');
    });

    it('names the allergens above the dishes', () => {
        const order = orderIn(OrderState.Received, {
            allergensToAvoid: [inventTerm('Noten'), inventTerm('Melk')],
        });
        expect(toText(cardOf(order, BEFORE))).toContain(
            'Bestelde gerechten\n⚠️ Vermijdt: noten, melk\n',
        );
    });

    it('keeps dishes beyond the first 25', () => {
        const order = orderIn(OrderState.Received);
        const [line] = order.lines;
        if (!line) {
            throw new Error('The invented order has no dish');
        }
        const lines = Array.from({ length: 27 }, () => line);
        expect(
            toText(cardOf({ ...order, lines }, BEFORE)).split(line.name),
        ).toHaveLength(28);
    });
});

describe('the buttons', () => {
    const start = at('17:00').getTime() / 1000;

    it.each([
        [
            OrderState.Received,
            [
                '2:a:os:1042.received.preparing:',
                `2:a:od:1042.${start}:`,
                '2:s:mo:1042:',
            ],
        ],
        [
            OrderState.Preparing,
            [
                '2:a:os:1042.preparing.ready:',
                `2:a:od:1042.${start}:`,
                '2:s:mo:1042:',
            ],
        ],
        [
            OrderState.Ready,
            [
                '2:a:os:1042.ready.picked_up:',
                '2:a:os:1042.ready.not_picked_up:',
                '2:s:mo:1042:',
            ],
        ],
        [
            OrderState.NotPickedUp,
            ['2:a:os:1042.not_picked_up.picked_up:', '2:s:mo:1042:'],
        ],
        [OrderState.CancelRequested, ['2:a:ox:1042.again:', '2:s:mo:1042:']],
        [OrderState.PickedUp, ['2:s:mo:1042:']],
        [OrderState.WaitingForPayment, ['2:s:mo:1042:']],
        [OrderState.PaymentExpired, ['2:s:mo:1042:']],
        [OrderState.Cancelled, []],
    ])('of %s follow the steps', (state, buttons) => {
        expect(buttonsOf(state)).toEqual(buttons);
    });

    it('say from when "not picked up" works', () => {
        const order = orderIn(OrderState.Ready);
        const end = order.pickup?.end;
        expect(toText(cardOf(order, BEFORE))).toContain(
            `Niet opgehaald · na ${end}]`,
        );
        expect(toText(cardOf(order, AFTER))).toContain('Niet opgehaald]');
    });

    it('have no delay without a pickup time', () => {
        const order = orderIn(OrderState.Received, { booking: null });
        expect(toText(cardOf(order, BEFORE))).not.toContain('15 min later');
        expect(toText(cardOf(order, BEFORE))).toContain(
            'Geen afhaaltijd bekend',
        );
    });
});

describe('a finished order', () => {
    it.each([
        OrderState.PickedUp,
        OrderState.Cancelled,
        OrderState.NotPickedUp,
    ])('%s keeps details until the card is forgotten', (state) => {
        const order = orderIn(state, {}, at('18:00'));
        order.origin = { source: 'campaign', detail: 'example / menu' };
        order.cancelCause = 'changed';
        const alert = orderAlertText(order, 'Controleer de betaling');
        for (const text of [
            toText(cardOf(order, AFTER)),
            toText(orderScreen(order, AFTER)),
            alert,
        ]) {
            for (const part of [
                'Anna Voorbeeld',
                'anna@example.test',
                order.contact.phone,
                'Zonder ui',
                'example / menu',
            ]) {
                expect(text).toContain(part);
            }
        }
        if (state === OrderState.Cancelled) {
            expect(alert).toContain('het winkelmandje opnieuw geopend');
        }
        const forgotten = forgottenCard({
            number: order.number,
            state,
            totalCents: order.amounts.total.netCents,
        });
        expect(toText(forgotten)).not.toMatch(PERSONAL);
    });

    it('keeps long notes available on protected pages', () => {
        const order = orderIn(OrderState.Cancelled);
        const note = order.notes[0];
        if (!note) {
            throw new Error('Missing invented note');
        }
        note.text = 'Keuken 🥙 '.repeat(500) + 'Laatste regel';
        const first = orderScreen(order, AFTER);
        expect(first.pages?.total).toBe(2);
        expect(first.isProtected).toBe(true);
        expect(toText(orderScreen(order, AFTER, null, 2))).toContain(
            'Laatste regel',
        );
    });

    it.each([RefundState.AtMollie, RefundState.Done])(
        'shows what was paid back once it is %s',
        (state) => {
            const order = orderIn(
                OrderState.PickedUp,
                { money: { refunds: [inventRefund({ state })] } },
                at('18:00'),
            );
            expect(toText(cardOf(order, AFTER))).toMatch(
                /5,45 terugbetaald, .*5,45 blijft over/,
            );
        },
    );

    it('names the difference after a change by itself', () => {
        const purpose = RefundPurpose.Difference;
        const order = orderIn(
            OrderState.PickedUp,
            { money: { refunds: [inventRefund({ purpose })] } },
            at('18:00'),
        );
        expect(toText(cardOf(order, AFTER))).toMatch(
            /5,45 terugbetaald na een wijziging/,
        );
    });

    it('says that a difference is still on its way', () => {
        const refund = inventRefund({
            purpose: RefundPurpose.Difference,
            state: RefundState.AtMollie,
        });
        const order = orderIn(
            OrderState.PickedUp,
            { money: { refunds: [refund] } },
            at('18:00'),
        );
        const text = toText(cardOf(order, AFTER));
        expect(text).toMatch(/5,45 onderweg naar de klant na een wijziging/);
        expect(text).not.toMatch(/5,45 terugbetaald/);
    });

    it('is silent about a second payment that went back', () => {
        const second = inventPayment({
            id: 'molpay_two',
            outcome: PaymentOutcome.PaidBack,
        });
        const order = orderIn(
            OrderState.PickedUp,
            {
                money: {
                    online: [inventPayment(), second],
                    refunds: [
                        inventRefund({
                            amount_cents: 1090,
                            mollie_payment_id: second.id,
                        }),
                    ],
                },
            },
            at('18:00'),
        );
        expect(toText(cardOf(order, AFTER))).not.toContain('terugbetaald');
    });
});

describe('the screen that a person opens', () => {
    it('ends with the three newest lines of the history', () => {
        const order = orderIn(OrderState.Ready, {
            changes: [
                inventChange(null, OrderState.Received, '10:02'),
                inventChange(
                    OrderState.Received,
                    OrderState.Preparing,
                    '15:00',
                ),
                inventChange(OrderState.Preparing, OrderState.Ready, '16:00'),
            ],
        });
        const screen = orderScreen(order, BEFORE);
        expect(screen.isPrivate).toBe(true);
        const [, activity = ''] = toText(screen).split(
            'Recente activiteit\n',
            2,
        );
        expect(activity.split('\n\n', 1)[0]?.split('\n')).toHaveLength(3);
        expect(activity).toContain('Klaar voor afhalen');
    });
});

describe('the mark of a card', () => {
    const markAt = (now: Date, start = at('17:00')) => {
        const order = orderIn(OrderState.Ready, {
            booking: inventBooking({ starts_at: start }),
        });
        return markOf(order.state, messageOfCard(order, now));
    };

    it('changes with the text or a button, and only then', () => {
        expect(markAt(BEFORE)).toEqual(markAt(at('16:31')));
        expect(markAt(BEFORE)).not.toEqual(markAt(AFTER));
        expect(markAt(BEFORE)).not.toEqual(markAt(BEFORE, at('16:45')));
    });

    it('is written and read', () => {
        const mark = markAt(BEFORE);
        expect(readMark(writeMark(mark))).toEqual(mark);
        expect(readMark(null)).toBeNull();
    });
});
