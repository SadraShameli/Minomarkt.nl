import type { MedusaContainer } from '@medusajs/framework/types';
import { momentOf } from '@minomarkt/shared/dates';
import { ProblemCode } from '@minomarkt/shared/problems';
import { HoursSettings } from '@minomarkt/shared/settings/hours';
import type { StaffPerson } from '@minomarkt/shared/shapes/staff';
import { Channel, Role } from '@minomarkt/shared/values/people';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { readProblem } from '~/lib/problem';
import {
    dayWithHours,
    startDayHours,
} from '../../../src/workflows/settings/set-day-hours.ts';

const calls = vi.hoisted(() => ({
    askConfirmation: vi.fn(),
    listPickupBookings: vi.fn(),
    listPickupDays: vi.fn(),
    readShortToCollect: vi.fn(),
}));

vi.mock('../../../src/modules/staff/access/confirm.ts', () => ({
    askConfirmation: calls.askConfirmation,
    useConfirmation: vi.fn(),
}));
vi.mock('../../../src/modules/system/settings/read.ts', () => ({
    readSettings: async () => HoursSettings.parse({}),
}));
vi.mock('../../../src/workflows/staff-orders/confirm-day.ts', () => ({
    readDayForStaff: vi.fn(),
}));
vi.mock('../../../src/workflows/staff-orders/read/to-tell.ts', () => ({
    readShortToCollect: calls.readShortToCollect,
}));

const DAY = '2130-01-09';
const HOURS = { closes: '18:00', opens: '14:00' };
const CLOSED = {
    closed: true,
    closes: null,
    day: DAY,
    opens: null,
    person: 'staff_closer',
    reason: 'Vakantie',
};
const owner: StaffPerson = {
    id: 'staff_1',
    userId: 'user_1',
    name: 'Invented Owner',
    email: 'owner@example.test',
    role: Role.Owner,
    telegramNumbers: [],
    secondStepDone: true,
};
const scope = { resolve: () => calls } as unknown as MedusaContainer;

function booking(orderId: string, start: string, end: string) {
    return {
        ends_at: momentOf(DAY, end),
        hold_until: null,
        order_id: orderId,
        starts_at: momentOf(DAY, start),
        state: 'active',
    };
}

beforeEach(() => {
    vi.resetAllMocks();
    calls.listPickupDays.mockResolvedValue([]);
});

describe('other hours for a day', () => {
    it('stand next to the reason and person of a closed day', () => {
        expect(dayWithHours(CLOSED, DAY, HOURS, 'staff_1')).toEqual({
            ...CLOSED,
            ...HOURS,
        });
    });

    it('go away again, but a closed day stays closed', () => {
        const open = dayWithHours(null, DAY, HOURS, 'staff_1');
        expect(open).toMatchObject({ ...HOURS, closed: false });
        expect(dayWithHours(open, DAY, null, 'staff_1')).toBeNull();
        expect(
            dayWithHours({ ...CLOSED, ...HOURS }, DAY, null, 'staff_1'),
        ).toEqual(CLOSED);
    });

    it('that are the same change nothing', () => {
        const stored = { ...CLOSED, ...HOURS };
        expect(dayWithHours(stored, DAY, HOURS, 'staff_1')).toBe(stored);
    });

    it('first show the orders that fall outside', async () => {
        calls.listPickupBookings.mockResolvedValue([
            booking('order_early', '12:00', '12:15'),
            booking('order_late', '17:45', '18:00'),
        ]);
        calls.readShortToCollect.mockResolvedValue([
            { name: 'Verzonnen Klant', number: '101', pickup: null },
        ]);
        await startDayHours(
            scope,
            { channel: Channel.Dashboard, person: owner },
            DAY,
            { hours: HOURS, seen: null },
        );
        expect(calls.readShortToCollect).toHaveBeenCalledExactlyOnceWith(
            scope,
            ['order_early'],
        );
        expect(calls.askConfirmation.mock.calls[0]?.[4]).toEqual(
            expect.arrayContaining([expect.stringContaining('#101')]),
        );
    });

    it('are refused when someone else changed them meanwhile', async () => {
        calls.listPickupDays.mockResolvedValue([
            { ...CLOSED, closed: false, closes: '17:00', opens: '13:00' },
        ]);
        const work = startDayHours(
            scope,
            { channel: Channel.Dashboard, person: owner },
            DAY,
            { hours: HOURS, seen: null },
        );
        const error = await work.catch((thrown: unknown) => thrown);
        expect(readProblem(error)?.code).toBe(ProblemCode.ChangedMeanwhile);
        expect(calls.askConfirmation).not.toHaveBeenCalled();
    });
});
