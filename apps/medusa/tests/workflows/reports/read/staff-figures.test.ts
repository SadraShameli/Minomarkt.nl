import {
    AmountPart,
    AmountRowKind,
    BookingState,
    OrderSource,
    OrderState,
    PayMethod,
    WayToPay,
} from '@minomarkt/shared/values/order';
import { describe, expect, it, vi } from 'vitest';

import {
    PeriodChoice,
    type PeriodQuestion,
} from '~/workflows/reports/read/period';
import {
    readFigures,
    readStaffFigures,
} from '~/workflows/reports/read/staff-figures';

import { barsOf, figuresOf, rowsOf, textOf, titlesOf } from './blocks.ts';
import {
    DAY,
    type PretendOrder,
    pretendShop,
    saleOf,
    tablesOf,
} from './pretend-shop.ts';

vi.mock('~/modules/system/settings/read', () => ({
    readSettings: vi.fn(),
}));

const NOW = new Date('2027-01-09T17:30:00.000Z');
const ONLINE = [{ cents: 1000 }];
const pickupAt = (starts: string, ends: string) => [{ day: DAY, starts, ends }];

const EVERY_STATE: readonly PretendOrder[] = [
    { number: 1, received: false, state: OrderState.WaitingForPayment },
    { number: 2, received: false, state: OrderState.PaymentExpired },
    {
        number: 3,
        state: OrderState.Received,
        way: WayToPay.Cash,
        rows: [saleOf(1000)],
        bookings: pickupAt('19:00', '19:15'),
        dishes: [
            { name: 'Pizza', pieces: 2 },
            { name: 'Statiegeld', pieces: 1, part: AmountPart.Deposit },
        ],
        notes: [{ fromCustomer: true }],
    },
    {
        number: 4,
        state: OrderState.Preparing,
        rows: [saleOf(1000)],
        online: ONLINE,
        bookings: pickupAt('17:00', '17:15'),
        dishes: [{ name: 'Ayran', pieces: 2 }],
        origin: OrderSource.GoogleBusiness,
    },
    {
        number: 5,
        state: OrderState.Ready,
        way: WayToPay.Cash,
        rows: [saleOf(1000)],
        bookings: pickupAt('17:30', '17:45'),
        origin: OrderSource.GoogleBusiness,
    },
    {
        number: 6,
        state: OrderState.Ready,
        rows: [saleOf(1000)],
        online: ONLINE,
        bookings: pickupAt('18:30', '18:45'),
        origin: null,
    },
    {
        number: 7,
        state: OrderState.PickedUp,
        way: WayToPay.Cash,
        rows: [saleOf(1000), { kind: AmountRowKind.Refund, cents: -200 }],
        cash: [{ cents: 1000 }],
        refunds: [{ cents: 200, ofCash: true }],
        dishes: [{ name: 'Pizza', pieces: 1 }],
    },
    {
        number: 8,
        state: OrderState.NotPickedUp,
        way: WayToPay.Cash,
        rows: [saleOf(1000), { kind: AmountRowKind.Reversed, cents: -1000 }],
    },
    {
        number: 9,
        state: OrderState.CancelRequested,
        rows: [saleOf(1000)],
        online: [{ cents: 1000, method: PayMethod.CreditCard }],
    },
    {
        number: 10,
        state: OrderState.Cancelled,
        rows: [saleOf(1000), { kind: AmountRowKind.Refund, cents: -1000 }],
        online: ONLINE,
        refunds: [{ cents: 1000 }],
        bookings: [{ day: DAY, starts: '12:00', state: BookingState.Freed }],
        dishes: [{ name: 'Pizza', pieces: 9 }],
        notes: [{ person: 'staff_1' }],
    },
    {
        number: 11,
        state: OrderState.PickedUp,
        rows: [saleOf(1000), { kind: AmountRowKind.Refund, cents: -1000 }],
        online: ONLINE,
        refunds: [{ cents: 1000 }],
    },
    {
        number: 12,
        state: OrderState.PickedUp,
        rows: [saleOf(1000), { kind: AmountRowKind.Chargeback, cents: -1000 }],
        online: ONLINE,
    },
];

const TODAY: PeriodQuestion = { choice: PeriodChoice.Today };

function report(
    orders: readonly PretendOrder[],
    question: PeriodQuestion = TODAY,
) {
    return readStaffFigures(pretendShop(tablesOf(orders)), question, {
        now: NOW,
    });
}

describe('the figures of a day with every state', () => {
    it('add up the sales', async () => {
        expect(figuresOf(await report(EVERY_STATE), 'Verkoop')).toEqual({
            Bestelwaarde: 7000,
            Bestellingen: 7,
            'Totaal, ook geannuleerd': 10,
            'Gemiddeld per bestelling': 1000,
            Betaald: 7000,
            Terugbetaald: 2200,
            'Teruggehaald door de bank': 1000,
            'Nog te ontvangen': 2000,
        });
    });

    it('keep the cash apart', async () => {
        expect(figuresOf(await report(EVERY_STATE), 'Contant')).toEqual({
            'Contant ontvangen, na terugbetalingen': 800,
            'Nog contant te ontvangen': 2000,
        });
    });

    it('count every outcome', async () => {
        expect(figuresOf(await report(EVERY_STATE), 'Afhandeling')).toEqual({
            Nieuw: 1,
            'In voorbereiding': 1,
            'Klaar voor afhalen': 1,
            'Klaar, afhaaltijd voorbij': 1,
            'Nog niet klaar, afhaaltijd voorbij': 1,
            Opgehaald: 3,
            'Niet opgehaald': 1,
            'Annulering aangevraagd': 1,
            Geannuleerd: 1,
        });
    });

    it('know the times and the notes', async () => {
        expect(figuresOf(await report(EVERY_STATE), 'Afhalen')).toEqual({
            'Eerste afhaaltijd': '17:00',
            'Laatste afhaaltijd': '19:00',
            'Met een opmerking': 2,
        });
    });

    it('put the busiest hour first', async () => {
        expect(barsOf(await report(EVERY_STATE), 'Drukste uren')).toEqual([
            ['17:00 tot 18:00', 5],
            ['18:00 tot 19:00', 1],
            ['19:00 tot 20:00', 1],
        ]);
    });

    it('count dishes without deposits and cancelled orders', async () => {
        expect(
            rowsOf(await report(EVERY_STATE), 'Meest bestelde gerechten'),
        ).toEqual([
            ['Pizza', 3],
            ['Ayran', 2],
        ]);
    });

    it('divide the orders over the ways of paying', async () => {
        expect(
            rowsOf(await report(EVERY_STATE), 'Bestelwaarde per betaalmethode'),
        ).toEqual([
            ['Betalen bij afhalen', 4, 4000],
            ['iDEAL', 3, 3000],
        ]);
    });

    it('divide the orders over their origin', async () => {
        expect(rowsOf(await report(EVERY_STATE), 'Herkomst')).toEqual([
            ['Direct', 4],
            ['Google Bedrijfsprofiel', 2],
            ['Onbekend', 1],
        ]);
    });

    it('name the date and leave the days out', async () => {
        const today = await report(EVERY_STATE);
        expect(today.dateName).toBe('Afhaaldag: 9 jan 2027');
        expect(titlesOf(today)).not.toContain('Per dag');
    });
});

describe('the figures', () => {
    it('leave out an order that waits for its cancellation (N8)', async () => {
        const day = await report([
            { number: 1, rows: [saleOf(1000)] },
            {
                number: 2,
                rows: [saleOf(1234)],
                state: OrderState.CancelRequested,
            },
        ]);
        expect(figuresOf(day, 'Verkoop')).toMatchObject({
            Bestelwaarde: 1000,
            Bestellingen: 1,
        });
    });

    it('name the way an order to pay in the shop was paid (N1)', async () => {
        const day = await report([
            {
                number: 1,
                online: ONLINE,
                rows: [saleOf(1000)],
                way: WayToPay.Cash,
            },
        ]);
        expect(rowsOf(day, 'Bestelwaarde per betaalmethode')).toEqual([
            ['iDEAL', 1, 1000],
        ]);
    });

    it('put equal dishes and hours in a fixed order', async () => {
        const day = await report([
            {
                number: 1,
                bookings: pickupAt('18:00', '18:15'),
                dishes: [
                    { name: 'Wrap', pieces: 1 },
                    { name: 'Çorba', pieces: 1 },
                ],
            },
            { number: 2, bookings: pickupAt('17:00', '17:15') },
        ]);
        expect(rowsOf(day, 'Meest bestelde gerechten')).toEqual([
            ['Çorba', 1],
            ['Wrap', 1],
        ]);
        expect(barsOf(day, 'Drukste uren').map(([hour]) => hour)).toEqual([
            '17:00 tot 18:00',
            '18:00 tot 19:00',
        ]);
    });

    it('move cash from open to received at pickup', async () => {
        const order = {
            number: 1,
            way: WayToPay.Cash,
            rows: [saleOf(1234)],
        };
        const ready = await report([{ ...order, state: OrderState.Ready }]);
        const pickedUp = await report([
            {
                ...order,
                state: OrderState.PickedUp,
                cash: [{ cents: 1234 }],
            },
        ]);
        expect(Object.values(figuresOf(ready, 'Contant'))).toEqual([0, 1234]);
        expect(Object.values(figuresOf(pickedUp, 'Contant'))).toEqual([
            1234, 0,
        ]);
        expect(figuresOf(ready, 'Verkoop').Bestelwaarde).toBe(1234);
    });

    it('list every day of a period, also without orders', async () => {
        const week = await report(
            [
                { number: 1, rows: [saleOf(1234)] },
                {
                    number: 2,
                    rows: [saleOf(1000)],
                    bookings: [{ day: '2027-01-07' }],
                },
            ],
            { choice: PeriodChoice.Days7 },
        );
        expect(rowsOf(week, 'Per dag')).toEqual([
            ['2027-01-03', 0, 0],
            ['2027-01-04', 0, 0],
            ['2027-01-05', 0, 0],
            ['2027-01-06', 0, 0],
            ['2027-01-07', 1, 1000],
            ['2027-01-08', 0, 0],
            ['2027-01-09', 1, 1234],
        ]);
    });

    it('show a long period per month', async () => {
        const total = await report(
            [
                { number: 1, rows: [saleOf(1234)] },
                {
                    number: 2,
                    rows: [saleOf(1000)],
                    bookings: [{ day: '2026-10-01' }],
                },
                { number: 3, rows: [saleOf(1000)], bookings: [] },
            ],
            { choice: PeriodChoice.Total },
        );
        expect(rowsOf(total, 'Per maand')).toEqual([
            ['okt 2026', 1, 1000],
            ['nov 2026', 0, 0],
            ['dec 2026', 0, 0],
            ['jan 2027', 1, 1234],
        ]);
        expect(figuresOf(total, 'Verkoop')).toMatchObject({
            Bestellingen: 3,
            'Bestellingen zonder afhaaltijd': 1,
        });
        expect(total.dateName).toBe('Afhaaldag');
    });

    it('say it in one sentence when there are no orders', async () => {
        const empty = await report([]);
        expect(titlesOf(empty)).toEqual(['Verkoop']);
        expect(textOf(empty, 'Verkoop')).toBe(
            'Er zijn geen bestellingen voor vandaag.',
        );
    });
});

describe('the total of all orders', () => {
    const PLACED = [
        '2025-12-31T22:59:59.000Z',
        '2025-12-31T23:00:00.000Z',
        '2026-03-29T00:30:00.000Z',
        '2026-10-25T01:30:00.000Z',
        '2026-10-31T23:00:00.000Z',
        '2027-01-09T10:00:00.000Z',
    ];
    const ORDERS: readonly PretendOrder[] = PLACED.flatMap((placedAt, round) =>
        EVERY_STATE.map((order) => ({
            ...order,
            number: round * EVERY_STATE.length + order.number,
            placedAt,
        })),
    );

    it('adds the orders of every month up once', async () => {
        const scope = pretendShop(tablesOf(ORDERS));
        expect(await readFigures(scope, null, NOW)).toMatchObject({
            averageCents: 1000,
            cashCents: 4800,
            chargedBackCents: 6000,
            days: new Map([[DAY, { orders: 42, valueCents: 42_000 }]]),
            dishes: [
                ['Pizza', 18],
                ['Ayran', 12],
            ],
            firstTime: '17:00',
            hours: [
                ['17:00 tot 18:00', 30],
                ['18:00 tot 19:00', 6],
                ['19:00 tot 20:00', 6],
            ],
            lastTime: '19:00',
            notes: 12,
            openCashCents: 12_000,
            openCents: 12_000,
            orders: 42,
            origins: [
                [OrderSource.Direct, 24],
                [OrderSource.GoogleBusiness, 12],
                [OrderSource.Unknown, 6],
            ],
            outcome: {
                cancelled: 6,
                cancelRequested: 6,
                notPickedUp: 6,
                notReadyTooLate: 6,
                pickedUp: 18,
                preparing: 6,
                ready: 6,
                readyTooLate: 6,
                received: 6,
            },
            paidCents: 42_000,
            refundedCents: 13_200,
            totalOrders: 60,
            valueCents: 42_000,
            ways: [
                [WayToPay.Cash, { orders: 24, valueCents: 24_000 }],
                [PayMethod.Ideal, { orders: 18, valueCents: 18_000 }],
            ],
            withoutTime: 0,
        });
    });

    it('is nothing without orders', async () => {
        const figures = await readFigures(pretendShop({}), null, NOW);
        expect(figures).toMatchObject({
            averageCents: 0,
            firstTime: null,
            lastTime: null,
            orders: 0,
            totalOrders: 0,
            valueCents: 0,
        });
    });
});
