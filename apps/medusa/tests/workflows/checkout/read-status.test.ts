import type { MedusaContainer } from '@medusajs/framework/types';
import { Settings } from '@minomarkt/shared/settings/groups';
import { ShopStatus } from '@minomarkt/shared/shapes/pickup';
import { Weekday } from '@minomarkt/shared/values/order';
import type { SettingGroup } from '@minomarkt/shared/values/staff-actions';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { PICKUP_MODULE } from '~/modules/pickup/index';
import { readStatus } from '~/workflows/checkout/read-status';

const { orderPassWorks, readSettings, saved } = vi.hoisted(() => {
    const saved: Record<string, Record<string, unknown>> = {};
    return {
        orderPassWorks: vi.fn(),
        readSettings: vi.fn(),
        saved,
    };
});

vi.mock('~/modules/system/settings/read', () => ({
    readSettings,
}));

vi.mock('~/modules/system/order-pass', () => ({
    orderPassWorks,
}));

const REOPENS_AT = '2027-01-10T11:00:00.000Z';

const listPickupDays = vi.fn();

const scope = {
    resolve: (name: string) =>
        name === PICKUP_MODULE ? { listPickupDays } : undefined,
} as unknown as MedusaContainer;

beforeEach(() => {
    vi.useFakeTimers({ now: new Date('2027-01-09T12:00:00.000Z') });
    vi.clearAllMocks();
    for (const group of Object.keys(saved)) {
        Reflect.deleteProperty(saved, group);
    }
    readSettings.mockImplementation(async (group: SettingGroup) =>
        Settings[group].parse(saved[group] ?? {}),
    );
    listPickupDays.mockResolvedValue([]);
    orderPassWorks.mockResolvedValue(false);
});

afterEach(() => {
    vi.useRealTimers();
});

describe('the hours', () => {
    it('gives the live values, pickup and shop apart', async () => {
        const status = await readStatus(scope, null);
        expect(ShopStatus.parse(status)).toEqual(status);
        expect(status).toMatchObject({
            now: '2027-01-09T12:00:00.000Z',
            daysAhead: 7,
            leadMinutes: 30,
            orderingOn: true,
            otherDays: [],
            reopensAt: null,
            slotMinutes: 15,
        });
        expect(status.pickupHours).toEqual(
            Object.values(Weekday).map((weekday) => ({
                weekday,
                closed: false,
                opens: '12:00',
                closes: '21:00',
            })),
        );
        expect(status.shopHours).toEqual(
            Object.values(Weekday).map((weekday) => ({
                weekday,
                closed: false,
                opens: weekday === Weekday.Sunday ? '10:00' : '09:00',
                closes: '19:00',
            })),
        );
    });

    it('changes pickup and not the shop on a closed day', async () => {
        const before = await readStatus(scope, null);
        listPickupDays.mockResolvedValue([
            {
                id: 'pickday_1',
                day: '2027-01-11',
                closed: true,
                opens: null,
                closes: null,
                reason: 'Verbouwing',
                person: 'user_1',
            },
        ]);
        const after = await readStatus(scope, null);
        expect(after.otherDays).toEqual([
            { day: '2027-01-11', closed: true, opens: null, closes: null },
        ]);
        expect(after.shopHours).toEqual(before.shopHours);
        expect(after.pickupHours).toEqual(before.pickupHours);
    });

    it('asks other days from today in the shop on', async () => {
        vi.setSystemTime(new Date('2027-01-09T23:30:00.000Z'));
        await readStatus(scope, null);
        expect(listPickupDays).toHaveBeenCalledWith(
            { day: { $gte: '2027-01-10' } },
            { order: { day: 'ASC' } },
        );
    });

    it('never answers with settings that were kept', async () => {
        await readStatus(scope, null);
        for (const [, choice] of readSettings.mock.calls) {
            expect(choice).toEqual({ fresh: true });
        }
    });
});

describe('ordering that is off', () => {
    beforeEach(() => {
        saved.ordering = { enabled: false, reopensAt: REOPENS_AT };
    });

    it('says when it opens again', async () => {
        expect(await readStatus(scope, null)).toMatchObject({
            orderingOn: false,
            reopensAt: REOPENS_AT,
        });
        expect(orderPassWorks).not.toHaveBeenCalled();
    });

    it('names no moment that has passed', async () => {
        vi.setSystemTime(new Date(REOPENS_AT));
        expect(await readStatus(scope, null)).toMatchObject({
            orderingOn: false,
            reopensAt: null,
        });
    });

    it('is on for the visitor with a pass that works', async () => {
        orderPassWorks.mockResolvedValue(true);
        expect(await readStatus(scope, 'pass')).toMatchObject({
            orderingOn: true,
            reopensAt: null,
        });
        expect(orderPassWorks).toHaveBeenCalledWith(scope, 'pass');
    });

    it('stays off with a pass that does not work', async () => {
        expect(await readStatus(scope, 'old')).toMatchObject({
            orderingOn: false,
        });
    });
});

it('does not look at a pass while ordering is on', async () => {
    expect(await readStatus(scope, 'pass')).toMatchObject({
        orderingOn: true,
    });
    expect(orderPassWorks).not.toHaveBeenCalled();
});
