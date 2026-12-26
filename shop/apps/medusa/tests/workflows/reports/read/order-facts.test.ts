import { AlertKind } from '@minomarkt/shared/values/message-kinds';
import {
    BookingState,
    OrderSource,
    OrderState,
    PaymentOutcome,
    PayMethod,
    WayToPay,
} from '@minomarkt/shared/values/order';
import { describe, expect, it } from 'vitest';

import type { MoneyRows } from '../../../../src/workflows/staff-orders/read/order-money.ts';
import {
    type OrderQuestion,
    OtherWay,
    readReportOrders,
    ReportDate,
    type ReportOrder,
    wayPaid,
} from '../../../../src/workflows/reports/read/order-facts.ts';
import {
    DAY,
    idOf,
    joinTables,
    type PretendOrder,
    pretendShop,
    saleOf,
    type Tables,
    tablesOf,
} from './pretend-shop.ts';

const TODAY = { from: DAY, to: DAY };

async function read(
    orders: readonly PretendOrder[],
    question: Partial<OrderQuestion> = {},
    more: Tables = {},
): Promise<ReportOrder[]> {
    const turns = await Array.fromAsync(
        readReportOrders(pretendShop(joinTables(tablesOf(orders), more)), {
            date: ReportDate.PickupDay,
            period: TODAY,
            placedBefore: null,
            ...question,
        }),
    );
    return turns.flat();
}

async function numbers(
    orders: readonly PretendOrder[],
    question: Partial<OrderQuestion> = {},
): Promise<number[]> {
    return (await read(orders, question)).map(
        ({ record }) => record.visible_number,
    );
}

describe('the orders of a report', () => {
    it('are found by the last pickup day', async () => {
        const moved = {
            number: 1,
            bookings: [
                { day: DAY, state: BookingState.Freed },
                { day: '2027-01-10' },
            ],
        };
        await expect(numbers([moved])).resolves.toEqual([]);
        await expect(
            numbers([moved], {
                period: { from: '2027-01-10', to: '2027-01-10' },
            }),
        ).resolves.toEqual([1]);
    });

    it('keep the last pickup day after a cancel', async () => {
        const [order] = await read([
            {
                number: 1,
                state: OrderState.Cancelled,
                bookings: [
                    { day: '2027-01-08', state: BookingState.Freed },
                    { day: DAY, starts: '18:00', state: BookingState.Freed },
                ],
            },
        ]);
        expect(order?.pickup?.day).toBe(DAY);
        expect(order?.pickup?.startsAt.toISOString()).toBe(
            '2027-01-09T17:00:00.000Z',
        );
    });

    it('leave out what was never received', async () => {
        const orders = [
            {
                number: 1,
                received: false,
                state: OrderState.WaitingForPayment,
            },
            { number: 2, received: false, state: OrderState.PaymentExpired },
            { number: 3 },
        ];
        await expect(numbers(orders)).resolves.toEqual([3]);
    });

    it('hold an old order without the moment it was received', async () => {
        const orders = [
            { number: 1, received: false, state: OrderState.PickedUp },
            { number: 2, received: false, state: OrderState.NotPickedUp },
            { number: 3, received: false, state: OrderState.Cancelled },
        ];
        await expect(numbers(orders)).resolves.toEqual([1, 2]);
    });

    it('without a time are only in the total', async () => {
        const orders = [{ number: 1, bookings: [] }, { number: 2 }];
        await expect(numbers(orders)).resolves.toEqual([2]);
        const all = await read(orders, { period: null });
        expect(all.map(({ pickup }) => pickup === null)).toEqual([
            true,
            false,
        ]);
    });

    it('are found by the Dutch day they were placed', async () => {
        const orders = [
            { number: 1, placedAt: '2027-01-08T22:59:59.000Z' },
            { number: 2, placedAt: '2027-01-08T23:00:00.000Z' },
            { number: 3, placedAt: '2027-01-09T22:59:59.000Z' },
            { number: 4, placedAt: '2027-01-09T23:00:00.000Z' },
        ];
        await expect(
            numbers(orders, { date: ReportDate.OrderDay }),
        ).resolves.toEqual([2, 3]);
    });

    it('are found by the day an amount was booked', async () => {
        const orders = [
            { number: 1, rows: [{ ...saleOf(1234), bookedOn: DAY }] },
            { number: 2, rows: [{ ...saleOf(1234), bookedOn: '2027-01-08' }] },
        ];
        await expect(
            numbers(orders, { date: ReportDate.BookedDay }),
        ).resolves.toEqual([1]);
    });

    it('can stop at a moment', async () => {
        const orders = [
            { number: 1, placedAt: '2027-01-09T13:29:59.000Z' },
            { number: 2, placedAt: '2027-01-09T13:30:00.000Z' },
        ];
        await expect(
            numbers(orders, {
                placedBefore: new Date('2027-01-09T13:30:00.000Z'),
            }),
        ).resolves.toEqual([1]);
    });

    it('come in turns of 500', async () => {
        const orders = Array.from({ length: 501 }, (_, place) => ({
            number: place + 1,
        }));
        const turns = await Array.fromAsync(
            readReportOrders(pretendShop(tablesOf(orders)), {
                date: ReportDate.PickupDay,
                period: TODAY,
                placedBefore: null,
            }),
        );
        expect(turns.map(({ length }) => length)).toEqual([500, 1]);
    });

    it('have an unknown origin when nothing was kept', async () => {
        const [order] = await read([{ number: 1, origin: null }]);
        expect(order?.origin).toBe(OrderSource.Unknown);
    });
});

describe('a note', () => {
    it('counts when a customer or a person wrote it', async () => {
        const orders = await read([
            { number: 1, notes: [{ fromCustomer: true }] },
            { number: 2, notes: [{ person: 'staff_1' }] },
            { number: 3 },
        ]);
        expect(orders.map(({ hasNote }) => hasNote)).toEqual([
            true,
            true,
            false,
        ]);
    });

    it('of the system counts only when staff must act', async () => {
        const orders = await read(
            [
                { number: 1, notes: [{}] },
                { number: 2, notes: [{}] },
            ],
            {},
            {
                Messages: [
                    {
                        id: 'msg_1',
                        kind: AlertKind.WelcomeTwice,
                        place: 'dashboard',
                        subject: `order:${idOf(1)}`,
                    },
                ],
            },
        );
        expect(orders.map(({ hasNote }) => hasNote)).toEqual([true, false]);
    });
});

describe('the way of paying', () => {
    function wayOf(order: Omit<PretendOrder, 'number'>) {
        const tables = tablesOf([{ ...order, number: 1 }]);
        const money = {
            cash: tables.CashPayments,
            online: tables.MolliePayments,
        } as unknown as MoneyRows;
        return wayPaid({ way_to_pay: order.way ?? WayToPay.Online }, money);
    }

    it('is the first that was paid', () => {
        expect(
            wayOf({
                online: [{ cents: 1000, paidAt: '2027-01-09T09:00:00.000Z' }],
                cash: [{ cents: 234, at: '2027-01-09T16:00:00.000Z' }],
            }),
        ).toBe(PayMethod.Ideal);
    });

    it('is online after a choice for cash that was paid online', () => {
        expect(
            wayOf({
                way: WayToPay.Cash,
                online: [{ cents: 1234, method: PayMethod.CreditCard }],
            }),
        ).toBe(PayMethod.CreditCard);
    });

    it('is cash as long as nothing was paid', () => {
        expect(wayOf({ way: WayToPay.Cash })).toBe(OtherWay.Cash);
    });

    it('does not look at money that went back or was taken back', () => {
        expect(
            wayOf({
                way: WayToPay.Cash,
                online: [{ cents: 1234, outcome: PaymentOutcome.PaidBack }],
                cash: [{ cents: 1234, takenBack: true }],
            }),
        ).toBe(OtherWay.Cash);
    });

    it('is nothing for an online order without a payment', () => {
        expect(wayOf({ online: [] })).toBe(OtherWay.Nothing);
    });

    it('is another one without a known method', () => {
        expect(wayOf({ online: [{ cents: 1234, method: null }] })).toBe(
            OtherWay.Other,
        );
    });
});
