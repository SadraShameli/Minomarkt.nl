import type { OrderInShort } from '@minomarkt/shared/shapes/order';
import {
    OrderState,
    PayState,
    WayToPay,
} from '@minomarkt/shared/values/order';
import { describe, expect, it } from 'vitest';

import {
    BoardFilter,
    BoardGroup,
    BoardShown,
    boardOfDay,
    boardOfOpen,
    groupOf,
    isInFilter,
    toHandOver,
} from '../../../../src/workflows/staff-orders/read/board.ts';

const TODAY = '2027-01-09';
const NOW = new Date('2027-01-09T16:00:00Z');

function invent(values: Partial<OrderInShort> = {}): OrderInShort {
    return {
        id: 'order_one',
        number: '1001',
        state: OrderState.Received,
        payState: PayState.ToPay,
        way: WayToPay.Cash,
        method: null,
        pickup: { day: TODAY, start: '18:00', end: '18:15' },
        placedAt: '2027-01-09T10:00:00.000Z',
        name: 'Noor Voorbeeld',
        phone: '0612345678',
        dishes: [],
        customerNote: '',
        hasStaffNote: false,
        totalCents: 1000,
        toCollectCents: 1000,
        ...values,
    };
}

const at = (start: string, end: string, day = TODAY) => ({
    pickup: { day, start, end },
});

describe('groupOf and isInFilter', () => {
    it.each([
        ['just before the end', at('16:46', '17:01'), 'today', 'now'],
        ['just at the end', at('16:45', '17:00'), 'today', 'now'],
        ['just after the end', at('16:44', '16:59'), 'late', 'now'],
        ['within two hours', at('18:59', '19:14'), 'today', 'now'],
        ['two hours ahead', at('19:00', '19:15'), 'today', 'laterToday'],
        ['yesterday', at('18:00', '18:15', '2027-01-08'), 'earlier', 'earlier'],
        ['tomorrow', at('12:00', '12:15', '2027-01-10'), 'later', 'future'],
        ['no time', { pickup: null }, 'noTime', 'noTime'],
    ])('%s', (_, place, group, filter) => {
        const order = invent(place);
        expect(groupOf(order, NOW)).toBe(group);
        const fits = Object.values(BoardFilter).filter((one) =>
            isInFilter(order, one, NOW),
        );
        expect(fits).toEqual([BoardFilter.All, filter]);
    });

    it('keeps a late order that waits for its customer apart', () => {
        const ready = invent({
            ...at('16:00', '16:15'),
            state: OrderState.Ready,
        });
        expect(groupOf(ready, NOW)).toBe(BoardGroup.LateReady);
    });
});

describe('boardOfDay', () => {
    const orders = [
        invent({ id: 'later', ...at('19:00', '19:15') }),
        invent({ id: 'first' }),
        invent({
            id: 'cancelled',
            state: OrderState.Cancelled,
            totalCents: 5000,
        }),
        invent({ id: 'gone', state: OrderState.PickedUp, totalCents: 1501 }),
        invent({ id: 'other', ...at('18:00', '18:15', '2027-01-10') }),
    ];

    it('adds up only what has a value, and counts every order', () => {
        expect(boardOfDay(TODAY, orders, BoardShown.All)).toMatchObject({
            averageCents: 1167,
            count: 4,
            perState: { received: 2, cancelled: 1, picked_up: 1 },
            totalCents: 3501,
        });
    });

    it.each([
        [BoardShown.Open, ['first', 'later']],
        [BoardShown.Finished, ['cancelled', 'gone']],
    ])('shows %s orders per time', (shown, ids) => {
        const { times } = boardOfDay(TODAY, orders, shown);
        expect(times.flatMap((time) => time.orders.map(({ id }) => id))).toEqual(
            ids,
        );
    });
});

describe('the value of a day (N8)', () => {
    it.each([
        ['cancelled', { state: OrderState.Cancelled }],
        ['waiting for its cancellation', { state: OrderState.CancelRequested }],
        ['refunded', { payState: PayState.Refunded }],
    ])('leaves out an order that is %s', (_, values) => {
        const orders = [invent(), invent({ id: 'order_two', ...values })];
        expect(boardOfDay(TODAY, orders, BoardShown.All)).toMatchObject({
            averageCents: 1000,
            count: 2,
            totalCents: 1000,
        });
    });
});

describe('boardOfOpen', () => {
    it('lists the groups in their order, without finished orders', () => {
        const board = boardOfOpen(
            [
                invent({ id: 'none', pickup: null }),
                invent({ id: 'done', state: OrderState.PickedUp }),
                invent({ id: 'today' }),
                invent({ id: 'late', ...at('12:00', '12:15') }),
            ],
            BoardFilter.All,
            NOW,
        );
        expect(board.groups.map(({ group }) => group)).toEqual([
            BoardGroup.Late,
            BoardGroup.Today,
            BoardGroup.NoTime,
        ]);
        expect(board).toMatchObject({ count: 3, totalCents: 3000 });
    });
});

describe('toHandOver', () => {
    it('takes only ready orders of today', () => {
        const ready = { state: OrderState.Ready };
        expect(
            toHandOver(
                [
                    invent({ id: 'yes', ...ready }),
                    invent({ id: 'not ready' }),
                    invent({
                        id: 'tomorrow',
                        ...ready,
                        ...at('12:00', '12:15', '2027-01-10'),
                    }),
                ],
                NOW,
            ),
        ).toEqual(['yes']);
    });
});
