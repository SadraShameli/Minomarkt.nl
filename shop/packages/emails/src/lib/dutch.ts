import { tz } from '@date-fns/tz';
import { format, parseISO } from 'date-fns';
import { nl } from 'date-fns/locale';

import { momentOf, SHOP_TIME_ZONE } from '@minomarkt/shared/dates';
import type { Day, Moment } from '@minomarkt/shared/shapes/basics';
import type { ChosenTime } from '@minomarkt/shared/shapes/pickup';

const inDutch = { in: tz(SHOP_TIME_ZONE), locale: nl };

export function dateText(moment: Moment): string {
    return format(parseISO(moment), 'd MMMM yyyy', inDutch);
}

export function momentText(moment: Moment): string {
    return format(parseISO(moment), 'd MMMM yyyy · HH:mm', inDutch);
}

export function dayText(day: Day): string {
    return format(momentOf(day, '12:00'), 'EEEE d MMMM yyyy', inDutch);
}

export function pickupText({ day, start, end }: ChosenTime): string {
    return `${dayText(day)} · ${start}–${end}`;
}

export function pickupTextWithoutYear({ day, start, end }: ChosenTime): string {
    return `${format(momentOf(day, start), 'EEEE d MMMM', inDutch)} · ${start}–${end}`;
}

export function shortPickupText({ day, start }: ChosenTime): string {
    return `${format(momentOf(day, start), 'EEEE d MMMM', inDutch)} om ${start}`;
}
