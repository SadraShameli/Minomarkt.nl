import type { ClockTime } from '@minomarkt/shared/shapes/basics';
import type { ShopStatus } from '@minomarkt/shared/shapes/pickup';

import type { OpeningNow } from '~/components/page/opening-text';
import { orderingOffText } from '~/components/problem-text/checkout';
import { unbroken } from '~/lib/unbroken';

const HINT_MINUTES = 75;
const MINUTES_IN_HOUR = 60;

type Rules = Pick<
    ShopStatus,
    | 'daysAhead'
    | 'leadMinutes'
    | 'orderingOn'
    | 'reopensAt'
    | 'slotMinutes'
>;

function minutesOf(time: ClockTime): number {
    const [hours = 0, minutes = 0] = time.split(':').map(Number);
    return hours * MINUTES_IN_HOUR + minutes;
}

function clockTimeOf(minutes: number): ClockTime {
    return [Math.floor(minutes / MINUTES_IN_HOUR), minutes % MINUTES_IN_HOUR]
        .map((part) => String(part).padStart(2, '0'))
        .join(':');
}

export function openingWithHint(
    { text, time, today, tomorrow }: OpeningNow,
    { daysAhead, leadMinutes, orderingOn, reopensAt, slotMinutes }: Rules,
): string {
    if (!orderingOn) {
        return unbroken(`${text}. ${orderingOffText(reopensAt)}`);
    }
    if (today === null) {
        return text;
    }
    const now = minutesOf(time);
    const lastMoment = Math.max(
        0,
        minutesOf(today.closes) - slotMinutes - leadMinutes,
    );
    if (now < lastMoment - HINT_MINUTES) {
        return text;
    }
    if (now < lastMoment) {
        return unbroken(
            `${text}. Vandaag afhalen? Bestel dan voor ${clockTimeOf(lastMoment)}.`,
        );
    }
    return tomorrow === null || daysAhead === 1
        ? text
        : unbroken(
              `Afhalen van ${tomorrow.opens} tot ${tomorrow.closes}. Bestel nu voor morgen.`,
          );
}

export function pickupWindowText({
    daysAhead,
    leadMinutes,
    slotMinutes,
}: Pick<ShopStatus, 'daysAhead' | 'leadMinutes' | 'slotMinutes'>): string {
    const days = daysAhead === 1 ? 'dag' : 'dagen';
    return `Je kiest bij het afrekenen een afhaalmoment in blokken van ${slotMinutes} minuten, op zijn vroegst ${leadMinutes} minuten na je bestelling en tot ${daysAhead} ${days} vooruit.`;
}
