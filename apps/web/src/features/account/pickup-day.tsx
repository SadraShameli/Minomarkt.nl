'use client';

import { dayOf } from '@minomarkt/shared/dates';

import { useClock } from '~/components/page/opening-status';

import type { PickupDayTexts } from './dates';

export function PickupDay({ day, isToday, other, today }: PickupDayTexts) {
    const moment = useClock();
    const isNow = moment === null ? isToday : dayOf(moment) === day;
    return isNow ? today : other;
}
