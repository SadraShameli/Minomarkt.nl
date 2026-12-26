import { SHOP_TIME_ZONE } from '@minomarkt/shared/dates';
import type { Moment } from '@minomarkt/shared/shapes/basics';

const signed = new Intl.NumberFormat('nl-NL', { signDisplay: 'exceptZero' });

const longDay = new Intl.DateTimeFormat('nl-NL', {
    dateStyle: 'long',
    timeZone: SHOP_TIME_ZONE,
});

const euros = new Intl.NumberFormat('nl-NL', {
    currency: 'EUR',
    style: 'currency',
});

const CENTS_IN_EURO = 100;

export function signedPoints(points: number): string {
    return signed.format(points);
}

export function dateText(moment: Moment): string {
    return longDay.format(new Date(moment));
}

export function dayText(day: string): string {
    return dateText(`${day}T12:00:00Z`);
}

export function euroText(cents: number): string {
    return euros.format(cents / CENTS_IN_EURO);
}
