'use client';

import { dayOf } from '@minomarkt/shared/dates';

import { useClock } from '~/components/page/opening-status';

import type { PickupDayTexts } from './dates';

export function PickupDay({ day, now, other, today }: PickupDayTexts) {
    const moment = useClock() ?? new Date(now);
    return dayOf(moment) === day ? today : other;
}
