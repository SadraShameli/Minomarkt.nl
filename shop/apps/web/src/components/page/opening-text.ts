import { addDays, dayOf, timeOf } from '@minomarkt/shared/dates';
import type { ClockTime, Day } from '@minomarkt/shared/shapes/basics';
import type { DayHours, OtherDay } from '@minomarkt/shared/shapes/pickup';
import { Weekday } from '@minomarkt/shared/values/order';

import { unbroken } from '~/lib/unbroken';

export interface OpeningDays {
    readonly days: readonly DayHours[];
    readonly otherDays?: readonly OtherDay[];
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

type Hours = Pick<DayHours, 'closed' | 'closes' | 'opens'>;

const CLOSED_TODAY = 'Vandaag gesloten';
const CLOSED = 'Gesloten';
const WEEKDAYS = Object.values(Weekday);
export const DAY_NAMES: Readonly<Record<Weekday, string>> = {
    [Weekday.Monday]: 'maandag',
    [Weekday.Tuesday]: 'dinsdag',
    [Weekday.Wednesday]: 'woensdag',
    [Weekday.Thursday]: 'donderdag',
    [Weekday.Friday]: 'vrijdag',
    [Weekday.Saturday]: 'zaterdag',
    [Weekday.Sunday]: 'zondag',
};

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

function rangeText({ closes, opens }: OpenTimes): string {
    return `van ${opens} tot ${closes}`;
}

function todayText(times: OpenTimes): string {
    return `Vandaag open ${rangeText(times)}`;
}

function textNow(
    time: ClockTime,
    today: null | OpenTimes,
    tomorrow: null | OpenTimes,
): string {
    if (!today) {
        return CLOSED_TODAY;
    }
    if (time < today.opens) {
        return todayText(today);
    }
    if (time < today.closes) {
        return `Nu open tot ${today.closes}`;
    }
    return tomorrow
        ? `Morgen open ${rangeText(tomorrow)}`
        : 'Nu gesloten';
}

export function openingAt(hours: OpeningDays, moment: Date): OpeningNow {
    const day = dayOf(moment);
    const time = timeOf(moment);
    const today = timesOn(hours, day);
    const tomorrow = timesOn(hours, addDays(day, 1));

    return {
        day,
        isOpen: today !== null && time >= today.opens && time < today.closes,
        text: unbroken(textNow(time, today, tomorrow)),
        time,
        today,
        tomorrow,
    };
}

export function openingOfDay(hours: OpeningDays, moment: Date): string {
    const today = timesOn(hours, dayOf(moment));

    return unbroken(today ? todayText(today) : CLOSED_TODAY);
}

function rangeOf(hours: DayHours | undefined): string {
    const times = openTimes(hours);

    return times ? `${times.opens}–${times.closes}` : CLOSED;
}

export function pickupSummary(days: readonly DayHours[]): string {
    const open = WEEKDAYS.flatMap((weekday) => {
        const times = openTimes(days.find((day) => day.weekday === weekday));
        return times
            ? [{ name: DAY_NAMES[weekday], range: rangeText(times) }]
            : [];
    });
    const [first] = open;
    if (!first) {
        return '';
    }
    const isDaily =
        open.length === WEEKDAYS.length &&
        open.every(({ range }) => range === first.range);

    return isDaily
        ? `Elke dag eten afhalen ${first.range}`
        : `Eten afhalen: ${open.map(({ name, range }) => `${name} ${range}`).join(', ')}`;
}

function labelOf(weekdays: readonly Weekday[]): string {
    const [first] = weekdays;
    const last = weekdays.at(-1);
    if (!first || !last) {
        return '';
    }
    const name = DAY_NAMES[first];
    const label = name.charAt(0).toUpperCase() + name.slice(1);

    return first === last ? label : `${label} t/m ${DAY_NAMES[last]}`;
}

export function hoursRows(
    pickup: readonly DayHours[],
    shop: readonly DayHours[],
): HoursRow[] {
    const rows: HoursRow[] = [];
    for (const weekday of WEEKDAYS) {
        const [pickupDay, shopDay] = [pickup, shop].map((days) =>
            days.find((hours) => hours.weekday === weekday),
        );
        if (!pickupDay && !shopDay) {
            continue;
        }
        const hours = { pickup: rangeOf(pickupDay), shop: rangeOf(shopDay) };
        const previous = rows.at(-1);
        const isSame =
            previous?.pickup === hours.pickup && previous.shop === hours.shop;
        const weekdays = isSame ? [...previous.weekdays, weekday] : [weekday];
        if (isSame) {
            rows.pop();
        }
        rows.push({ ...hours, label: labelOf(weekdays), weekdays });
    }

    return rows;
}
