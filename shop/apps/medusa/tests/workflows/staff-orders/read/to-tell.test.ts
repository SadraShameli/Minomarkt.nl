import { MessageKind } from '@minomarkt/shared/values/message-kinds';
import { describe, expect, it } from 'vitest';

import {
    affectedOrders,
    isTold,
} from '../../../../src/workflows/staff-orders/read/to-tell.ts';

const DAY = '2027-01-09';
const at = (time: string): Date => new Date(`2027-01-08T${time}:00Z`);
const CLOSED = at('10:00');

function move(orderId: string, time: string, oldDay: string, newDay: string) {
    return { movedAt: at(time), newDay, oldDay, orderId };
}

describe('affectedOrders', () => {
    it('holds what is booked and what was moved away afterwards', () => {
        expect(
            affectedOrders(
                DAY,
                CLOSED,
                ['stays', 'back'],
                [
                    move('left', '11:00', DAY, '2027-01-10'),
                    move('left', '12:00', '2027-01-10', '2027-01-11'),
                    move('before', '09:00', DAY, '2027-01-10'),
                    move('back', '11:00', DAY, '2027-01-10'),
                    move('elsewhere', '11:00', '2027-01-10', '2027-01-11'),
                ],
            ),
        ).toEqual([
            { changedAt: CLOSED, isMoved: false, orderId: 'stays' },
            { changedAt: CLOSED, isMoved: false, orderId: 'back' },
            { changedAt: at('12:00'), isMoved: true, orderId: 'left' },
        ]);
    });
});

describe('isTold', () => {
    const booked = { changedAt: CLOSED, isMoved: false, orderId: 'one' };
    const moved = { ...booked, isMoved: true };
    const told = (kind: MessageKind | null, time = '11:00') => [
        { at: at(time), kind, orderId: 'one' },
    ];

    it('counts a note of staff written after the change', () => {
        expect(isTold(booked, told(null))).toBe(true);
        expect(isTold(booked, told(null, '09:00'))).toBe(false);
        expect(isTold({ ...booked, orderId: 'two' }, told(null))).toBe(false);
    });

    it('counts a message with the time only after a move', () => {
        const reminder = told(MessageKind.OrderReminder);
        expect(isTold(moved, reminder)).toBe(true);
        expect(isTold(booked, reminder)).toBe(false);
    });
});
