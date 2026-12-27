import { shortWeekdayText, weekdayText } from '@minomarkt/shared/format';
import { isolated } from '@minomarkt/shared/isolated';
import type { Photo } from '@minomarkt/shared/shapes/catalogue';
import type {
    HoursForSite,
    SiteSettings,
} from '@minomarkt/shared/shapes/site-settings';
import { SHOP_NAME } from '@minomarkt/shared/shop-name';
import { Locale } from '@minomarkt/shared/values/locale';
import { Weekday } from '@minomarkt/shared/values/order';

import { weekdayName } from '~/components/page/opening-text';
import { pickupClockText } from '~/lib/dutch';
import { phoneText } from '~/lib/phone-text';

import type { MenuWords } from './menu-words';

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

function hoursOf(
    { closed, closes, opens }: HoursDay,
    { locale, sheets }: MenuWords,
): string {
    return closed || opens === null || closes === null
        ? sheets('hours.closed')
        : pickupClockText({ end: closes, start: opens }, locale);
}

function dayName(day: Weekday, { locale }: MenuWords): string {
    return weekdayName(
        day,
        locale,
        locale === Locale.Persian ? weekdayText : shortWeekdayText,
    );
}

function dayRange(from: Weekday, until: Weekday, words: MenuWords): string {
    const first = dayName(from, words);
    if (from === until) {
        return first;
    }
    const range = { first, last: dayName(until, words) };
    return WEEK.indexOf(until) - WEEK.indexOf(from) === 1
        ? words.sheets('hours.pair', range)
        : words.common('hours.range', range);
}

export function openingRows(
    days: readonly HoursDay[],
    words: MenuWords,
): OpeningRow[] {
    const shown = days
        .toSorted(
            (one, other) => WEEK.indexOf(one.day) - WEEK.indexOf(other.day),
        )
        .map((day) => ({ day: day.day, hours: hoursOf(day, words) }));
    const [first] = shown;
    if (
        first &&
        shown.length === WEEK.length &&
        shown.every(({ hours }) => hours === first.hours)
    ) {
        return [{ days: words.sheets('hours.daily'), hours: first.hours }];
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
        days: dayRange(range.first, range.last, words),
        hours: range.hours,
    }));
}

function groupName(
    { isPickup, name }: HoursGroup,
    { common, locale, sheets }: MenuWords,
): string {
    if (locale === Locale.Dutch) {
        return name;
    }
    return isPickup ? sheets('pickup') : common('hours.shop');
}

export function toBusiness(
    { company, hours, restaurant }: SiteSettings,
    siteHost: string,
    words: MenuWords,
): Business {
    const { locale } = words;
    const { city, locality, postcode, street } = company.address;
    return {
        addressLine: isolated(
            joined([street, joined([postcode, city], ' ')], ', '),
            locale,
        ),
        deliveryService: DELIVERY_SERVICE,
        deliveryUrl: restaurant.deliveryUrl,
        email: isolated(company.email, locale),
        locality:
            locality.charAt(0).toLocaleUpperCase(locale) + locality.slice(1),
        logo: company.logo,
        name: SHOP_NAME,
        openingGroups: hours.groups
            .filter(({ days }) => days.length > 0)
            .map((group) => ({
                isPickup: group.isPickup,
                name: groupName(group, words),
                rows: openingRows(group.days, words),
            })),
        phone: isolated(phoneText(company.phone), locale),
        siteHost: isolated(siteHost, locale),
        storePhoto: restaurant.photo,
        streetAndCity: isolated(joined([street, city], ', '), locale),
    };
}

export function pickupGroup({ openingGroups }: Business): OpeningGroup | null {
    return (
        openingGroups.find(({ isPickup }) => isPickup) ??
        openingGroups[0] ??
        null
    );
}
