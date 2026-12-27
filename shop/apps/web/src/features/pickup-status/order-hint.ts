import {
    clockTimeOf,
    minutesOf,
    startTimes,
} from '@minomarkt/shared/pickup-steps';
import type { ShopStatus } from '@minomarkt/shared/shapes/pickup';

import type { OpeningNow } from '~/components/page/opening-text';
import { orderingOffText } from '~/components/problem-text/checkout';
import { unbroken } from '~/lib/unbroken';

const HINT_MINUTES = 75;

type Rules = Pick<
    ShopStatus,
    | 'daysAhead'
    | 'leadMinutes'
    | 'orderingOn'
    | 'reopensAt'
    | 'slotMinutes'
>;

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
    const lastStart = startTimes(today, slotMinutes).at(-1);
    const lastMoment =
        lastStart === undefined
            ? 0
            : Math.max(0, minutesOf(lastStart) - Math.max(1, leadMinutes));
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
