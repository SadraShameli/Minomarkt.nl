import type { Photo } from '@minomarkt/shared/shapes/catalogue';
import type {
    HoursForSite,
    SiteSettings,
} from '@minomarkt/shared/shapes/site-settings';
import { SHOP_NAME } from '@minomarkt/shared/shop-name';
import { Weekday } from '@minomarkt/shared/values/order';

import { word } from '~/features/menu-designs/words';
import { phoneText } from '~/lib/phone-text';

const DELIVERY_SERVICE = 'Thuisbezorgd';
const WEEK = Object.values(Weekday);

type HoursGroup = HoursForSite['groups'][number];
type HoursDay = HoursGroup['days'][number];

export interface OpeningRow {
    readonly days: string;
    readonly hours: string;
}

export interface OpeningGroup {
    readonly isPickup: boolean;
    readonly name: string;
    readonly rows: readonly OpeningRow[];
}

export interface Business {
    readonly addressLine: string;
    readonly deliveryService: string;
    readonly deliveryUrl: string;
    readonly email: string;
    readonly locality: string;
    readonly logo: Photo | null;
    readonly name: string;
    readonly openingGroups: readonly OpeningGroup[];
    readonly phone: string;
    readonly siteHost: string;
    readonly storePhoto: Photo | null;
    readonly streetAndCity: string;
}

function joined(parts: readonly string[], separator: string): string {
    return parts.filter((part) => part !== '').join(separator);
}

function hoursOf({ closed, closes, opens }: HoursDay): string {
    return closed || opens === null || closes === null
        ? word('closed')
        : `${opens}–${closes}`;
}

function dayRange(first: Weekday, last: Weekday): string {
    if (first === last) {
        return word(first);
    }
    const isNextDay = WEEK.indexOf(last) - WEEK.indexOf(first) === 1;
    return `${word(first)} ${word(isNextDay ? 'day_and' : 'day_through')} ${word(last)}`;
}

export function openingRows(days: readonly HoursDay[]): OpeningRow[] {
    const shown = days
        .toSorted(
            (one, other) => WEEK.indexOf(one.day) - WEEK.indexOf(other.day),
        )
        .map((day) => ({ day: day.day, hours: hoursOf(day) }));
    const [first] = shown;
    if (
        first &&
        shown.length === WEEK.length &&
        shown.every(({ hours }) => hours === first.hours)
    ) {
        return [{ days: word('every_day'), hours: first.hours }];
    }

    const ranges: { first: Weekday; hours: string; last: Weekday }[] = [];
    for (const { day, hours } of shown) {
        const range = ranges.at(-1);
        if (
            range?.hours === hours &&
            WEEK.indexOf(day) === WEEK.indexOf(range.last) + 1
        ) {
            range.last = day;
        } else {
            ranges.push({ first: day, hours, last: day });
        }
    }
    return ranges.map((range) => ({
        days: dayRange(range.first, range.last),
        hours: range.hours,
    }));
}

export function toBusiness(
    { company, hours, restaurant }: SiteSettings,
    siteHost: string,
): Business {
    const { city, locality, postcode, street } = company.address;
    return {
        addressLine: joined([street, joined([postcode, city], ' ')], ', '),
        deliveryService: DELIVERY_SERVICE,
        deliveryUrl: restaurant.deliveryUrl,
        email: company.email,
        locality:
            locality.charAt(0).toLocaleUpperCase('nl') + locality.slice(1),
        logo: company.logo,
        name: SHOP_NAME,
        openingGroups: hours.groups
            .filter(({ days }) => days.length > 0)
            .map(({ days, isPickup, name }) => ({
                isPickup,
                name,
                rows: openingRows(days),
            })),
        phone: phoneText(company.phone),
        siteHost,
        storePhoto: restaurant.photo,
        streetAndCity: joined([street, city], ', '),
    };
}

export function pickupGroup({ openingGroups }: Business): OpeningGroup | null {
    return (
        openingGroups.find(({ isPickup }) => isPickup) ??
        openingGroups[0] ??
        null
    );
}
