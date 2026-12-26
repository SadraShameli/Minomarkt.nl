import { momentOf } from '@minomarkt/shared/dates';
import type { PickupForCart } from '@minomarkt/shared/shapes/checkout';
import type { PickupDay } from '@minomarkt/shared/shapes/pickup';
import { PickupTimeState } from '@minomarkt/shared/values/order';

export const TODAY = '2027-01-13';
export const TOMORROW = '2027-01-14';

const END: Readonly<Record<string, string>> = {
    '18:00': '18:15',
    '18:15': '18:30',
    '18:30': '18:45',
};

export function dayWith(
    day: string,
    states: Readonly<Record<string, PickupTimeState>>,
): PickupDay {
    return {
        closed: false,
        closes: '21:00',
        closing: null,
        day,
        opens: '12:00',
        times: Object.entries(states).map(([start, state]) => {
            const end = END[start] ?? '21:00';
            return {
                end,
                endsAt: momentOf(day, end).toISOString(),
                places: null,
                start,
                startsAt: momentOf(day, start).toISOString(),
                state,
            };
        }),
    };
}

export const EXAMPLE_PICKUP: PickupForCart = {
    days: [
        dayWith(TODAY, {
            '18:00': PickupTimeState.Full,
            '18:15': PickupTimeState.Free,
            '18:30': PickupTimeState.Free,
        }),
        dayWith(TOMORROW, {
            '18:00': PickupTimeState.Free,
            '18:15': PickupTimeState.Full,
            '18:30': PickupTimeState.Free,
        }),
    ],
    held: null,
    problem: null,
    start: { day: TODAY, end: '18:30', start: '18:15' },
};
