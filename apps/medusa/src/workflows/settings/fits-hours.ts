import type { HoursSettings } from '@minomarkt/shared/settings/hours';
import type { ChosenTime } from '@minomarkt/shared/shapes/cart-details';
import type { OtherDay } from '@minomarkt/shared/shapes/pickup';

import { openHoursOf } from '~/modules/pickup/times';

export function fitsHours(
    { day, end, start }: ChosenTime,
    hours: HoursSettings,
    otherDays: readonly OtherDay[],
): boolean {
    const open = openHoursOf(day, { hours, otherDays });
    return open !== null && start >= open.opens && end <= open.closes;
}
