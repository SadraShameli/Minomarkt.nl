import { asValue } from '@medusajs/framework/awilix';
import { createMedusaContainer } from '@medusajs/framework/utils';
import { HoursSettings } from '@minomarkt/shared/settings/hours';
import { PickupSettings } from '@minomarkt/shared/settings/pickup';
import { ActorKind } from '@minomarkt/shared/values/people';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { PEOPLE_MODULE } from '../../../src/modules/people/index.ts';
import {
    keepOffered,
    offeredTimes,
    savePickupTime,
} from '../../../src/workflows/account/save-pickup-time.ts';

vi.mock('../../../src/modules/system/settings/read.ts', () => ({
    readSettings: async (group: SettingGroup) =>
        group === SettingGroup.Hours
            ? HoursSettings.parse({})
            : PickupSettings.parse({}),
}));

function hoursOf(
    ...days: readonly { closed?: boolean; closes: string; opens: string }[]
): HoursSettings {
    const names = ['monday', 'tuesday', 'wednesday'];
    return HoursSettings.parse({
        groups: [
            {
                days: days.map(({ closed = false, closes, opens }, index) => ({
                    closed,
                    closes,
                    day: names[index],
                    opens,
                })),
                isPickup: true,
                name: 'Afhalen',
            },
        ],
    });
}

describe('the times to choose from', () => {
    it('go from the first opening to the last closing', () => {
        const times = offeredTimes(
            hoursOf(
                { closes: '20:00', opens: '12:00' },
                { closes: '21:30', opens: '16:00' },
                { closed: true, closes: '23:00', opens: '08:00' },
            ),
            { slotMinutes: 30 },
        );
        expect(times[0]).toBe('12:00');
        expect(times.at(-1)).toBe('21:00');
        expect(times).toHaveLength(19);
    });

    it('are the real times of each day, also with other openings', () => {
        expect(
            offeredTimes(
                hoursOf(
                    { closes: '12:45', opens: '12:00' },
                    { closes: '12:45', opens: '12:10' },
                ),
                { slotMinutes: 15 },
            ),
        ).toEqual(['12:00', '12:10', '12:15', '12:25', '12:30']);
    });

    it('are none when every day is closed', () => {
        expect(
            offeredTimes(
                hoursOf({ closed: true, closes: '20:00', opens: '12:00' }),
                { slotMinutes: 15 },
            ),
        ).toEqual([]);
    });

    it.each([
        ['18:00', '18:00'],
        ['18:07', null],
        [null, null],
        [undefined, null],
    ])('keep %s as %s', (time, kept) => {
        expect(keepOffered(time, ['17:45', '18:00'])).toBe(kept);
    });
});

describe('saving the preferred time', () => {
    const changeProfile = vi.fn();
    const scope = createMedusaContainer();
    scope.register(PEOPLE_MODULE, asValue({ changeProfile }));

    beforeEach(() => {
        changeProfile
            .mockReset()
            .mockResolvedValue({ preferred_pickup_time: null });
    });

    it.each([
        ['18:00', '18:00'],
        ['03:00', null],
        [null, null],
    ])('%s gives the checkout %s', async (time, kept) => {
        const { result } = await savePickupTime(scope).run({
            input: {
                actor: { customerId: 'cus_1', kind: ActorKind.Customer },
                wish: { time },
            },
        });
        expect(result).toEqual({ time: kept });
        expect(changeProfile).toHaveBeenCalledExactlyOnceWith('cus_1', {
            preferred_pickup_time: kept,
        });
    });
});
