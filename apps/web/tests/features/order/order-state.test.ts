import { ProblemCode } from '@minomarkt/shared/problems';
import { OrderView } from '@minomarkt/shared/shapes/order';
import type { ShopProblem } from '@minomarkt/shared/shapes/problem';
import { Locale } from '@minomarkt/shared/values/locale';
import { MessageChannel } from '@minomarkt/shared/values/message-kinds';
import {
    LatePayment,
    OrderState,
    PaymentState,
    PayState,
    RefundState,
    WayToPay,
} from '@minomarkt/shared/values/order';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { OrderExtra, OrderRow } from '~/features/order/order-kinds';
import { type OrderAround, orderState } from '~/features/order/order-state';

import { HELD_UNTIL, ORDER_EXAMPLES } from './order-examples';
import { orderWordsIn } from './order-words-in';

const PHONE = '020 000 1042';

const around: OrderAround = {
    ...orderWordsIn(Locale.Dutch),
    isSignedIn: false,
    phone: PHONE,
    pointsAreOn: false,
    ways: { confirmsByMail: true, confirmsBySms: false },
};

beforeEach(() => {
    vi.useFakeTimers({ now: Date.parse(HELD_UNTIL) - 1 });
});

afterEach(() => {
    vi.useRealTimers();
});

const BY_MAIL =
    'We hebben je bestelling ontvangen en gaan ermee aan de slag. Je ontvangt een bevestiging per e-mail.';
const NOT_PICKED_UP = `Je hebt deze bestelling niet opgehaald. Bel ons op ${PHONE} als je vragen hebt.`;
const REVIEW = 'Beoordeel ons op Google';

type Expected = readonly [
    row: OrderRow,
    title: string,
    text: string,
    buttons: readonly string[],
];

const TABLE: readonly Expected[] = [
    [
        1,
        'We wachten op je betaling',
        'We maken je betaling klaar. Dit duurt een paar seconden.',
        ['Opnieuw betalen', 'Bestelling wijzigen', 'Bestelling annuleren'],
    ],
    [
        2,
        'We wachten op je betaling',
        'Zodra je betaling binnen is, sturen we een bevestiging per e-mail. Dit duurt meestal minder dan een minuut.',
        [
            'Pagina vernieuwen',
            'Andere betaalmethode',
            'Bestelling wijzigen',
            'Bestelling annuleren',
        ],
    ],
    [
        3,
        'Betaling niet gelukt',
        'Je bestelling is nog niet betaald en wordt niet klaargemaakt. We houden je afhaalmoment vast tot 17:45.',
        [
            'Opnieuw betalen',
            'Contant of anders betalen',
            'Bestelling wijzigen',
            'Bestelling annuleren',
        ],
    ],
    [
        4,
        'Niet betaald',
        'Je afhaalmoment wordt niet meer vastgehouden, maar is nog vrij.',
        [
            'Opnieuw betalen',
            'Contant of anders betalen',
            'Bestelling wijzigen',
            'Bestelling annuleren',
        ],
    ],
    [
        5,
        'Niet betaald',
        `Betalen kan niet: je afhaalmoment is voorbij. Bestel opnieuw om een nieuw moment te kiezen. Al betaald? Bel ons eerst op ${PHONE}.`,
        ['Opnieuw bestellen'],
    ],
    [
        6,
        'Niet betaald',
        `Betalen kan niet: je afhaalmoment is niet beschikbaar. Bestel opnieuw om een nieuw moment te kiezen. Al betaald? Bel ons eerst op ${PHONE}.`,
        ['Opnieuw bestellen'],
    ],
    [
        7,
        'Niet betaald',
        'Betalen kan niet: je punten zijn niet meer beschikbaar. Bestel opnieuw.',
        ['Opnieuw bestellen'],
    ],
    [
        8,
        'Betaling niet bevestigd',
        `Je afhaalmoment is voorbij en je betaling is niet bevestigd. Is er geld afgeschreven? Bel ons op ${PHONE}. Zo niet, bestel dan opnieuw.`,
        ['Opnieuw bestellen'],
    ],
    [9, 'Bestelling geplaatst!', BY_MAIL, ['Opnieuw bestellen', REVIEW]],
    [10, 'Bestelling geplaatst!', BY_MAIL, ['Opnieuw bestellen', REVIEW]],
    [
        11,
        'Bestelling geplaatst!',
        `${BY_MAIL} Je betaalt €25,00 als je je bestelling ophaalt.`,
        ['Nu online betalen', 'Opnieuw bestellen', REVIEW],
    ],
    [
        12,
        'Betaling ontvangen',
        `Je betaling is binnen, maar je afhaalmoment was toen al voorbij. Bel ons op ${PHONE}, dan spreken we een nieuw moment af.`,
        ['Opnieuw bestellen'],
    ],
    [
        13,
        'Betaling ontvangen',
        `Je betaling is binnen, maar je afhaalmoment was intussen vol. We bellen je voor een ander moment. Wil je liever je geld terug? Bel ons op ${PHONE}.`,
        ['Opnieuw bestellen'],
    ],
    [
        14,
        'Bestelling geplaatst!',
        'We zijn je bestelling aan het klaarmaken.',
        ['Opnieuw bestellen', REVIEW],
    ],
    [
        15,
        'Klaar voor afhalen',
        'Goed nieuws: je bestelling staat klaar om opgehaald te worden. We zien je graag in de winkel.',
        ['Opnieuw bestellen', REVIEW],
    ],
    [16, 'Opgehaald', 'Eet smakelijk!', ['Opnieuw bestellen', REVIEW]],
    [17, 'Niet opgehaald', NOT_PICKED_UP, ['Opnieuw bestellen']],
    [18, 'Niet opgehaald', NOT_PICKED_UP, ['Opnieuw bestellen']],
    [
        19,
        'We annuleren je bestelling',
        `Deze bestelling wordt niet klaargemaakt. We regelen de terugbetaling. Vragen? Bel ons op ${PHONE}.`,
        ['Opnieuw bestellen'],
    ],
    [
        20,
        'Bestelling geannuleerd',
        'Deze bestelling wordt niet klaargemaakt. Je kunt dezelfde bestelling met één klik opnieuw plaatsen.',
        ['Opnieuw bestellen'],
    ],
    [
        21,
        'Bestelling geannuleerd',
        'Deze bestelling wordt niet klaargemaakt. Je krijgt €25,00 terug. Dat staat meestal binnen een paar werkdagen op je rekening.',
        ['Opnieuw bestellen'],
    ],
    [
        22,
        'Bestelling terugbetaald',
        'Het bedrag van deze bestelling is terugbetaald.',
        ['Opnieuw bestellen'],
    ],
    [
        23,
        'Bestelling geannuleerd',
        `Je geld terugbetalen is nog niet gelukt. Wij zijn ermee bezig. Vragen? Bel ons op ${PHONE}.`,
        ['Opnieuw bestellen'],
    ],
];

function exampleOf(row: OrderRow): OrderView {
    const example = ORDER_EXAMPLES.find((one) => one.row === row);
    if (example === undefined) {
        throw new Error(`Row ${row} has no example`);
    }
    return example.view;
}

function named(name: string): OrderView {
    const example = ORDER_EXAMPLES.find((one) => one.name === name);
    if (example === undefined) {
        throw new Error(`No example is called ${name}`);
    }
    return example.view;
}

function rowOf(view: OrderView): OrderRow {
    return orderState(view, around).row;
}

function labelsOf(view: OrderView): string[] {
    return orderState(view, around).buttons.map(({ label }) => label);
}

function extrasOf(view: OrderView, changes: Partial<OrderAround> = {}) {
    return orderState(view, { ...around, ...changes }).extras.map(
        ({ buttons, kind, text }) => ({
            buttons: buttons.map(({ label }) => label),
            kind,
            text,
        }),
    );
}

describe('the examples', () => {
    it.each(ORDER_EXAMPLES)(
        '$name is an order in row $row',
        ({ row, view }) => {
            expect(OrderView.parse(view)).toEqual(view);
            expect(rowOf(view)).toBe(row);
        },
    );

    it('has one of every row', () => {
        const rows = new Set(ORDER_EXAMPLES.map(({ row }) => row));
        expect(rows).toEqual(new Set(Object.values(OrderRow)));
        expect(TABLE.map(([row]) => row)).toEqual(Object.values(OrderRow));
    });
});

describe('the table', () => {
    it.each(TABLE)('row %i says "%s"', (row, title, text, buttons) => {
        const state = orderState(exampleOf(row), around);
        expect(state.title).toBe(title);
        expect(state.text).toBe(text);
        expect(state.buttons.map(({ label }) => label)).toEqual([
            ...buttons,
            'Contact',
        ]);
    });

    it.each(TABLE)('row %i has its opening and steps', (row) => {
        const { drawing, momentLabel, steps, tone } = orderState(
            exampleOf(row),
            around,
        );
        const isDark = row >= 9 && row <= 18 && row !== 12 && row !== 13;
        expect(tone).toBe(isDark ? 'dark' : 'sand');
        expect(drawing).toBe(isDark ? 'filled-bag' : 'clock');
        expect(momentLabel).toBe(
            isDark ? 'Afhaalmoment' : 'Gekozen afhaalmoment',
        );
        expect(steps).toHaveLength(row >= 9 && row <= 16 ? 4 : 0);
    });

    it('shows only buttons that the server allows', () => {
        const blocked = exampleOf(OrderRow.PickedUp).possible;
        for (const row of [1, 3, 4, 5, 6, 7, 8] as const) {
            const view = exampleOf(row);
            const possible = {
                ...blocked,
                again: blocked.pay,
                pay: view.possible.pay.possible
                    ? view.possible.pay
                    : blocked.pay,
            };
            expect(labelsOf({ ...view, possible })).toEqual(
                row <= 4 ? ['Opnieuw betalen', 'Contact'] : ['Contact'],
            );
        }
    });

    it('opens the cart again in rows 5 to 8 and orders again later', () => {
        const actionOf = (row: OrderRow) =>
            orderState(exampleOf(row), around).buttons[0]?.action;
        expect([5, 6, 7, 8].map((row) => actionOf(row as OrderRow))).toEqual([
            'change',
            'change',
            'change',
            'change',
        ]);
        expect(actionOf(OrderRow.CancelledUnpaid)).toBe('again');
    });
});

describe('waiting for a payment', () => {
    it('gives the text for after 20 seconds with its start', () => {
        const view = exampleOf(OrderRow.PaymentBeingMade);
        const later = {
            afterSeconds: 20,
            since: '2027-01-09T16:30:00.000Z',
            text: 'Het is niet gelukt om de betaling te starten. Probeer het opnieuw of kies een andere betaalmethode. Neem contact met ons op als het probleem blijft.',
        };
        expect(orderState(view, around).laterText).toEqual(later);
        expect(
            orderState({ ...view, lastAttempt: null }, around).laterText,
        ).toEqual(later);
        expect(
            orderState(exampleOf(OrderRow.PaymentOpen), around).laterText,
        ).toBeNull();
    });

    it.each([
        [PaymentState.Creating, 1],
        [PaymentState.Replaced, 1],
        [PaymentState.Open, 2],
        [PaymentState.Pending, 2],
        [PaymentState.Paid, 2],
        [PaymentState.Failed, 3],
        [PaymentState.Canceled, 3],
        [PaymentState.Expired, 3],
    ])('with an attempt that is %s is row %i', (state, row) => {
        const view = exampleOf(OrderRow.PaymentOpen);
        const { lastAttempt } = view;
        expect(
            rowOf({
                ...view,
                lastAttempt: lastAttempt && { ...lastAttempt, state },
            }),
        ).toBe(row);
    });

    const OPEN = named('Betaling staat open');
    const NOT_NOW = exampleOf(OrderRow.PickedUp).possible.pay;

    it('says plainly that an open payment is not paid', () => {
        const { text, title } = orderState(OPEN, around);
        expect(title).toBe('Betaling nog niet ontvangen');
        expect(text).toBe(
            'Net betaald? Wacht dan even. We houden je afhaalmoment vast tot 17:45. Betaal verder, of kies contant betalen bij het afhalen.',
        );
        expect(labelsOf(OPEN)).toEqual([
            'Verder met betalen',
            'Contant of anders betalen',
            'Bestelling wijzigen',
            'Bestelling annuleren',
            'Contact',
            'Pagina vernieuwen',
        ]);
    });

    it('names cash only when the shop takes it', () => {
        const possible = { ...OPEN.possible, otherWay: NOT_NOW };
        const { text } = orderState({ ...OPEN, possible }, around);
        expect(text).not.toContain('contant');
        expect(text).toContain('Je kunt nu verder betalen.');
        expect(labelsOf({ ...OPEN, possible })[1]).toBe('Andere betaalmethode');
    });

    it('names no moment and no way on that are not there', () => {
        const view = {
            ...OPEN,
            heldUntil: null,
            lastAttempt: OPEN.lastAttempt && {
                ...OPEN.lastAttempt,
                payAddress: null,
            },
        };
        expect(labelsOf(view)[0]).toBe('Opnieuw betalen');
        expect(orderState(view, around).text).toBe(
            'Net betaald? Wacht dan even. Je kunt contant betalen bij het afhalen.',
        );
    });

    it('promises no moment that is over', () => {
        vi.setSystemTime(HELD_UNTIL);
        for (const view of [OPEN, exampleOf(OrderRow.PaymentFailed)]) {
            expect(orderState(view, around).text).not.toContain('17:45');
        }
    });

    it('goes on paying only while the page of Mollie works', () => {
        const view = OPEN;
        const { lastAttempt } = view;
        expect(orderState(view, around).buttons[0]).toEqual({
            action: 'continue_paying',
            address: 'https://pay.example.test/checkout/example',
            label: 'Verder met betalen',
        });
        expect(
            labelsOf({
                ...view,
                lastAttempt: lastAttempt && {
                    ...lastAttempt,
                    payAddress: null,
                },
            }),
        ).not.toContain('Verder met betalen');
    });

    it('promises no mail without an address', () => {
        const view = exampleOf(OrderRow.PaymentOpen);
        const contact = { ...view.contact, email: null };
        const unreachable = { ...view, contact, messagesBy: null };
        expect(orderState(unreachable, around).text).toBe(
            'Zodra je betaling binnen is, bevestigen we je bestelling op deze pagina.',
        );
    });

    it('names no moment when nothing is held', () => {
        const view = exampleOf(OrderRow.PaymentFailed);
        expect(orderState({ ...view, heldUntil: null }, around).text).toBe(
            'Je bestelling is nog niet betaald en wordt niet klaargemaakt.',
        );
    });
});

describe('an order that has expired', () => {
    const time = { day: '2027-01-09', end: '18:45', start: '18:30' };
    const dish = { id: 'prod_1', name: 'Kapsalon' };
    const reasons: [ShopProblem, OrderRow, string][] = [
        [
            { code: ProblemCode.TimeNotOffered, values: time },
            6,
            'je afhaalmoment is niet beschikbaar',
        ],
        [
            { code: ProblemCode.DayClosed, values: { day: time.day } },
            6,
            'je afhaalmoment is niet beschikbaar',
        ],
        [
            { code: ProblemCode.CouponUsed, values: { code: 'TEST' } },
            7,
            'je kortingscode is niet meer beschikbaar',
        ],
        [
            {
                code: ProblemCode.NotEnoughStock,
                values: { item: dish, left: 0 },
            },
            7,
            'een gerecht is niet meer beschikbaar',
        ],
        [
            { code: ProblemCode.DishOff, values: { dish } },
            7,
            'een gerecht is niet meer beschikbaar',
        ],
    ];

    it.each(reasons)('with $code is row %i', (reason, row, text) => {
        const view = exampleOf(OrderRow.ExpiredTimeGone);
        const possible = {
            ...view.possible,
            pay: { possible: false, reason } as const,
        };
        const state = orderState({ ...view, possible }, around);
        expect(state.row).toBe(row);
        expect(state.text).toContain(text);
    });
});

describe('the order of the rows', () => {
    it.each([OrderState.Received, OrderState.Preparing])(
        'looks first at a late payment when it is %s',
        (state) => {
            const view = { ...exampleOf(OrderRow.ReceivedPaid), state };
            expect(rowOf({ ...view, late: LatePayment.Over })).toBe(12);
            expect(rowOf({ ...view, late: LatePayment.Full })).toBe(13);
        },
    );

    it('forgets that it was late when it is ready', () => {
        const view = exampleOf(OrderRow.Ready);
        expect(rowOf({ ...view, late: LatePayment.Over })).toBe(15);
    });

    const ROWS: Readonly<Record<OrderState, readonly OrderRow[]>> = {
        waiting_for_payment: [1, 2, 3],
        payment_expired: [4, 5, 6, 7, 8],
        received: [9, 10, 11, 12, 13],
        preparing: [12, 13, 14],
        ready: [15],
        picked_up: [16],
        not_picked_up: [17, 18],
        cancel_requested: [19],
        cancelled: [20, 21, 22, 23],
    };

    const pairs = Object.values(OrderState).flatMap((state) =>
        Object.values(PayState).flatMap((payState) =>
            Object.values(WayToPay).map((way) => ({ payState, state, way })),
        ),
    );

    it.each(pairs)('puts $state, $payState, $way in a row', (pair) => {
        const isPaid = pair.payState !== PayState.ToPay;
        const view = {
            ...exampleOf(OrderRow.ReceivedPaid),
            ...pair,
            openCents: isPaid ? 0 : 2500,
            paidCents: isPaid ? 2500 : 0,
        };
        expect(ROWS[pair.state]).toContain(rowOf(view));
    });
});

describe('a cancelled order', () => {
    const view = exampleOf(OrderRow.CancelledMoneyOnItsWay);
    const [first] = view.refunds;

    function refundsOf(...parts: [RefundState, number][]) {
        return parts.flatMap(([state, amountCents], place) =>
            first
                ? [{ ...first, amountCents, id: `refund_${place}`, state }]
                : [],
        );
    }

    it('counts only what is still to come', () => {
        const refunds = refundsOf(
            [RefundState.Done, 1000],
            [RefundState.AtMollie, 1500],
        );
        const state = orderState({ ...view, refunds }, around);
        expect(state.row).toBe(21);
        expect(state.text).toContain('Je krijgt €15,00 terug.');
    });

    it('is on its way before the first refund is asked', () => {
        expect(rowOf({ ...view, refunds: [] })).toBe(21);
    });

    it('is not on its way when the bank gave it back and nobody sent it', () => {
        expect(rowOf({ ...view, refunds: [], owedCents: 2500 })).toBe(23);
    });

    it('forgets a failed refund that was tried again', () => {
        const failed: [RefundState, number] = [RefundState.Failed, 2500];
        expect(
            rowOf({
                ...view,
                refunds: refundsOf(failed, [RefundState.Requested, 2500]),
            }),
        ).toBe(21);
        expect(
            rowOf({
                ...view,
                refunds: refundsOf(failed, [RefundState.Done, 2500]),
            }),
        ).toBe(22);
    });
});

describe('the steps', () => {
    it('gives the moment of ordering at the first one', () => {
        const { steps } = orderState(exampleOf(OrderRow.Preparing), around);
        expect(steps).toEqual([
            {
                drawing: 'account-phone',
                isCurrent: false,
                isDone: true,
                label: 'Ontvangen',
                moment: '2027-01-09T16:30:00.000Z',
            },
            {
                drawing: 'grill',
                isCurrent: true,
                isDone: false,
                label: 'In voorbereiding',
                moment: null,
            },
            {
                drawing: 'bag',
                isCurrent: false,
                isDone: false,
                label: 'Klaar voor afhalen',
                moment: null,
            },
            {
                drawing: 'wrap',
                isCurrent: false,
                isDone: false,
                label: 'Opgehaald',
                moment: null,
            },
        ]);
    });
});

describe('next to the state', () => {
    it('has nothing for a normal order', () => {
        expect(extrasOf(exampleOf(OrderRow.ReceivedPaid))).toEqual([]);
    });

    it('keeps an order for the shop while its online payment is open', () => {
        const view = named('Betalen in de winkel, online betaling staat open');
        expect(rowOf(view)).toBe(11);
        expect(extrasOf(view)).toEqual([
            {
                buttons: ['Verder met betalen'],
                kind: OrderExtra.OnlineOpen,
                text: 'Je online betaling loopt nog. Lukt het niet, dan betaal je bij het afhalen.',
            },
        ]);
        expect(labelsOf(view)).not.toContain('Nu online betalen');
    });

    it('keeps an order for the shop when its online payment failed', () => {
        const view = named('Betalen in de winkel, online betaling mislukt');
        expect(rowOf(view)).toBe(11);
        expect(extrasOf(view)).toEqual([
            {
                buttons: ['Nu online betalen'],
                kind: OrderExtra.OnlineFailed,
                text: 'Online betalen is niet gelukt. Je betaalt €25,00 bij het afhalen, of probeer het opnieuw.',
            },
        ]);
        expect(labelsOf(view)).not.toContain('Nu online betalen');
    });

    it('names the amount in the shop also when it is ready', () => {
        const view = named('Klaar, betalen in de winkel');
        expect(orderState(view, around).text).toMatch(
            /We zien je graag in de winkel\. Je betaalt .+25,00 als/,
        );
        expect(labelsOf(view)).toContain('Nu online betalen');
    });

    const MAIL = 'Je ontvangt een bevestiging per e-mail.';
    const SMS = 'Je ontvangt een sms met een link naar deze pagina.';
    const NOTHING =
        'Je krijgt hiervan geen bevestiging. Deze pagina is je bewijs, dus bewaar de link.';

    it.each([
        [MessageChannel.Email, true, false, MAIL],
        [MessageChannel.Email, false, true, NOTHING],
        [MessageChannel.Sms, true, true, SMS],
        [MessageChannel.Sms, true, false, NOTHING],
        [null, true, true, NOTHING],
    ])(
        'names only what goes out: by %s, mail %s, SMS %s',
        (messagesBy, confirmsByMail, confirmsBySms, words) => {
            const { text } = orderState(
                { ...exampleOf(OrderRow.ReceivedPaid), messagesBy },
                { ...around, ways: { confirmsByMail, confirmsBySms } },
            );
            expect(text).toBe(
                `We hebben je bestelling ontvangen en gaan ermee aan de slag. ${words}`,
            );
        },
    );

    it('promises no mail for an open payment when none can arrive', () => {
        const view = exampleOf(OrderRow.PaymentOpen);
        expect(orderState({ ...view, messagesBy: null }, around).text).toBe(
            'Zodra je betaling binnen is, bevestigen we je bestelling op deze pagina.',
        );
    });

    it('asks a difference without changing the state', () => {
        expect(extrasOf(named('Verschil na een wijziging'))).toEqual([
            {
                buttons: ['Nu betalen'],
                kind: OrderExtra.Difference,
                text: 'Nog te betalen: €5,50. Je kunt dit ook betalen bij het afhalen.',
            },
        ]);
    });

    it('shows a new time', () => {
        expect(
            extrasOf(named('Deel terugbetaald, ander moment')).map(
                ({ text }) => text,
            ),
        ).toEqual(['Je afhaalmoment is gewijzigd.']);
    });

    it('stops showing the new time after pickup', () => {
        const view = exampleOf(OrderRow.PickedUp);
        expect(extrasOf({ ...view, pickupChanged: true })).toEqual([]);
    });

    it('names money that came twice or went back to the bank', () => {
        expect(extrasOf(named('Dubbel betaald'))[0]?.text).toBe(
            'Je hebt €25,00 te veel betaald. We hebben dit teruggestuurd.',
        );
        expect(extrasOf(named('Dubbel betaald, nog niet terug'))).toEqual([
            expect.objectContaining({
                kind: OrderExtra.PaidTwiceStillOwed,
                text: 'Je hebt €25,00 te veel betaald. Je krijgt dit nog van ons terug.',
            }),
        ]);
        expect(
            extrasOf(named('Betaling teruggehaald door de bank'))[0]?.text,
        ).toBe(`Je bank heeft je betaling teruggehaald. Bel ons op ${PHONE}.`);
    });

    it.each([
        ['expected', 1, 'Je spaart 1 Mino Punt zodra'],
        ['expected', 12, 'Je spaart 12 Mino Punten zodra'],
        ['earned', 1, 'Je hebt 1 Mino Punt gespaard'],
        ['earned', 12, 'Je hebt 12 Mino Punten gespaard'],
        ['takenOff', 1, '1 gespaarde Mino Punt van deze bestelling is'],
        ['takenOff', 12, '12 gespaarde Mino Punten van deze bestelling zijn'],
        ['givenBack', 1, '1 ingewisselde Mino Punt is'],
        ['givenBack', 50, '50 ingewisselde Mino Punten zijn'],
    ])('tells of points that are %s: %i', (kind, points, text) => {
        const none = {
            earned: 0,
            expected: 0,
            givenBack: 0,
            spent: 0,
            takenOff: 0,
        };
        const view = {
            ...exampleOf(OrderRow.ReceivedPaid),
            account: true,
            points: { ...none, [kind]: points },
        };
        const extras = extrasOf(view);
        expect(extras).toHaveLength(1);
        expect(extras[0]?.text.startsWith(text)).toBe(true);
    });

    it('invites a guest only while there are points to earn', () => {
        const view = exampleOf(OrderRow.ReceivedPaid);
        expect(extrasOf(view, { pointsAreOn: true })).toEqual([
            {
                buttons: ['Inloggen of account aanmaken'],
                kind: OrderExtra.PointsInvitation,
                text: 'Met een account spaar je Mino Punten bij elke bestelling.',
            },
        ]);
        expect(extrasOf(view, { isSignedIn: true, pointsAreOn: true })).toEqual(
            [],
        );
        expect(
            extrasOf({ ...view, account: true }, { pointsAreOn: true }),
        ).toEqual([]);
        expect(
            extrasOf(exampleOf(OrderRow.PaymentFailed), { pointsAreOn: true }),
        ).toEqual([]);
    });
});
