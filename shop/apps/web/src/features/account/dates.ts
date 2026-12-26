import { tz } from '@date-fns/tz';
import { momentOf, SHOP_TIME_ZONE } from '@minomarkt/shared/dates';
import type { Day, Moment } from '@minomarkt/shared/shapes/basics';
import type { ChosenTime } from '@minomarkt/shared/shapes/pickup';
import { format } from 'date-fns';
import { nl } from 'date-fns/locale';

const inShop = { in: tz(SHOP_TIME_ZONE), locale: nl };

export function longDateText(moment: Moment): string {
    return format(moment, 'd MMMM yyyy', inShop);
}

export function shortDateText(moment: Moment): string {
    return format(moment, 'd MMM yyyy', inShop).replace('.', '');
}

export function pickupDayText(day: Day, today: Day): string {
    if (day === today) {
        return 'Vandaag';
    }
    const text = format(momentOf(day, '12:00'), 'EEEE d MMMM', inShop);
    return `${text.charAt(0).toUpperCase()}${text.slice(1)}`;
}

export function pickupTimeText({ end, start }: ChosenTime): string {
    return `${start}–${end}`;
}
