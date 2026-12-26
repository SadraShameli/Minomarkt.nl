import { tz } from '@date-fns/tz';
import { momentOf, SHOP_TIME_ZONE } from '@minomarkt/shared/dates';
import type { Cents, Day, Moment } from '@minomarkt/shared/shapes/basics';
import type { ChosenTime } from '@minomarkt/shared/shapes/pickup';
import { format } from 'date-fns';
import { nl } from 'date-fns/locale';

const CENTS_IN_EURO = 100;
const NOON = '12:00';

const euros = new Intl.NumberFormat('nl-NL', {
    currency: 'EUR',
    style: 'currency',
});

const inShop = { in: tz(SHOP_TIME_ZONE), locale: nl };

export function amountText(cents: Cents): string {
    return euros.format(cents / CENTS_IN_EURO);
}

export function momentText(moment: Moment): string {
    return format(moment, "EEEE d MMMM 'om' HH:mm", inShop);
}

export function dayText(moment: Moment): string {
    return format(moment, 'd MMMM', inShop);
}

export function pickupDateText({ day, start }: ChosenTime): string {
    return format(momentOf(day, start), 'EEEE d MMMM', inShop);
}

export function pickupClockText({ end, start }: ChosenTime): string {
    return `${start} - ${end}`;
}

export function pickupText(time: ChosenTime): string {
    return `${pickupDateText(time)}, ${pickupClockText(time)}`;
}

export function dateText(moment: Moment): string {
    return format(moment, 'd MMMM yyyy', inShop);
}

export function preorderDayText(day: Day): string {
    return format(momentOf(day, NOON), 'EEEE d MMMM', inShop);
}

export function startText({ day, start }: ChosenTime): string {
    return format(momentOf(day, start), "EEEE d MMMM '·' HH:mm", inShop);
}

export function dayInYearText(day: Day): string {
    return format(momentOf(day, NOON), 'd MMMM yyyy', inShop);
}
