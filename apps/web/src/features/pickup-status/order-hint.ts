import {
    clockTimeOf,
    minutesOf,
    startTimes,
} from '@minomarkt/shared/pickup-steps';
import type { ShopStatus } from '@minomarkt/shared/shapes/pickup';

import type { OpeningNow } from '~/components/page/opening-text';
import { orderingOffText } from '~/components/problem-text/checkout';
import type { ShopWords } from '~/components/problem-text/shop-words';
import type { Translator } from '~/lib/i18n/translator';
import { unbroken } from '~/lib/unbroken';

const HINT_MINUTES = 75;

type Rules = Pick<
    ShopStatus,
    'daysAhead' | 'leadMinutes' | 'orderingOn' | 'reopensAt' | 'slotMinutes'
>;

export function isOrderingOn(
    { orderingOn, reopensAt }: Pick<ShopStatus, 'orderingOn' | 'reopensAt'>,
    moment: Date | null,
): boolean {
    return (
        orderingOn ||
        (moment !== null &&
            reopensAt !== null &&
            moment >= new Date(reopensAt))
    );
}

export function openingWithHint(
    { text, time, today, tomorrow }: OpeningNow,
    rules: Rules,
    moment: Date,
    t: Translator<'opening'>,
    words: ShopWords,
): string {
    const { daysAhead, leadMinutes, reopensAt, slotMinutes } = rules;
    if (!isOrderingOn(rules, moment)) {
        return unbroken(`${text}. ${orderingOffText(reopensAt, words)}`);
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
            t('orderBefore', {
                opening: text,
                time: clockTimeOf(lastMoment),
            }),
        );
    }
    return tomorrow === null || daysAhead === 1
        ? text
        : unbroken(t('orderTomorrow', { ...tomorrow }));
}

export function pickupWindowText(
    {
        daysAhead,
        leadMinutes,
        slotMinutes,
    }: Pick<ShopStatus, 'daysAhead' | 'leadMinutes' | 'slotMinutes'>,
    t: Translator<'common'>,
): string {
    return t('pickupWindow', {
        days: daysAhead,
        lead: leadMinutes,
        slot: slotMinutes,
    });
}
