import { addDays, dayOf, timeOf } from '@minomarkt/shared/dates';
import { weekdayText } from '@minomarkt/shared/format';
import type { ClockTime, Day } from '@minomarkt/shared/shapes/basics';
import type { DayHours, OtherDay } from '@minomarkt/shared/shapes/pickup';
import { DEFAULT_LOCALE, type Locale } from '@minomarkt/shared/values/locale';
import { Weekday } from '@minomarkt/shared/values/order';

import { pickupClockText } from '~/lib/dutch';
import type { Translator } from '~/lib/i18n/translator';
import { unbroken } from '~/lib/unbroken';

export interface OpeningDays {
    readonly days: readonly DayHours[];
    readonly otherDays?: readonly OtherDay[] | undefined;
}

export interface OpenTimes {
    readonly closes: ClockTime;
    readonly opens: ClockTime;
}

export interface OpeningNow {
    readonly day: Day;
    readonly isOpen: boolean;
    readonly text: string;
    readonly time: ClockTime;
    readonly today: null | OpenTimes;
    readonly tomorrow: null | OpenTimes;
}

export interface HoursRow {
    readonly label: string;
    readonly pickup: string;
    readonly shop: string;
    readonly weekdays: readonly Weekday[];
}

export type OpeningTranslator = Translator<'opening'>;

interface Words {
    readonly locale: Locale;
    readonly t: Translator<'common.hours'>;
}

type Hours = Pick<DayHours, 'closed' | 'closes' | 'opens'>;

const WEEKDAYS = Object.values(Weekday);
const ANY_MONDAY = '2027-01-04';

export function weekdayName(
    weekday: Weekday,
    locale: Locale = DEFAULT_LOCALE,
    nameOf = weekdayText,
): string {
    return nameOf(addDays(ANY_MONDAY, WEEKDAYS.indexOf(weekday)), locale);
}

export function weekdayOf(day: Day): Weekday {
    const number = new Date(`${day}T12:00:00Z`).getUTCDay();

    return WEEKDAYS[(number + 6) % 7] ?? Weekday.Monday;
}

function openTimes(hours: Hours | undefined): null | OpenTimes {
    return hours && !hours.closed && hours.opens && hours.closes
        ? { closes: hours.closes, opens: hours.opens }
        : null;
}

function timesOn({ days, otherDays = [] }: OpeningDays, day: Day) {
    const weekday = weekdayOf(day);

    return openTimes(
        otherDays.find((other) => other.day === day) ??
            days.find((hours) => hours.weekday === weekday),
    );
}

function textNow(
    t: OpeningTranslator,
    time: ClockTime,
    today: null | OpenTimes,
    tomorrow: null | OpenTimes,
): string {
    if (!today) {
        return t('closedToday');
    }
    if (time < today.opens) {
        return t('openToday', { ...today });
    }
    if (time < today.closes) {
        return t('openUntil', { closes: today.closes });
    }
    return tomorrow ? t('openTomorrow', { ...tomorrow }) : t('closedNow');
}

export function openingAt(
    hours: OpeningDays,
    moment: Date,
    t: OpeningTranslator,
): OpeningNow {
    const day = dayOf(moment);
    const time = timeOf(moment);
    const today = timesOn(hours, day);
    const tomorrow = timesOn(hours, addDays(day, 1));

    return {
        day,
        isOpen: today !== null && time >= today.opens && time < today.closes,
        text: unbroken(textNow(t, time, today, tomorrow)),
        time,
        today,
        tomorrow,
    };
}

export function openingOfDay(
    hours: OpeningDays,
    moment: Date,
    t: OpeningTranslator,
): string {
    const today = timesOn(hours, dayOf(moment));

    return unbroken(today ? t('openToday', { ...today }) : t('closedToday'));
}

function rangeOf(hours: DayHours | undefined, words: Words): string {
    const times = openTimes(hours);

    return times
        ? pickupClockText(
              { end: times.closes, start: times.opens },
              words.locale,
          )
        : words.t('closed');
}

function labelOf(weekdays: readonly Weekday[], { locale, t }: Words): string {
    const [first] = weekdays;
    const last = weekdays.at(-1);
    if (!first || !last) {
        return '';
    }
    const name = weekdayName(first, locale);
    const label = name.charAt(0).toLocaleUpperCase(locale) + name.slice(1);

    return first === last
        ? label
        : t('range', { first: label, last: weekdayName(last, locale) });
}

export function hoursRows(
    pickup: readonly DayHours[],
    shop: readonly DayHours[],
    words: Words,
): HoursRow[] {
    const rows: HoursRow[] = [];
    for (const weekday of WEEKDAYS) {
        const [pickupDay, shopDay] = [pickup, shop].map((days) =>
            days.find((hours) => hours.weekday === weekday),
        );
        if (!pickupDay && !shopDay) {
            continue;
        }
        const hours = {
            pickup: rangeOf(pickupDay, words),
            shop: rangeOf(shopDay, words),
        };
        const previous = rows.at(-1);
        const isSame =
            previous?.pickup === hours.pickup && previous.shop === hours.shop;
        const weekdays = isSame ? [...previous.weekdays, weekday] : [weekday];
        if (isSame) {
            rows.pop();
        }
        rows.push({ ...hours, label: labelOf(weekdays, words), weekdays });
    }

    return rows;
}
