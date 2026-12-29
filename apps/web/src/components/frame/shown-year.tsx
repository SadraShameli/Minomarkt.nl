'use client';

import { dayOf } from '@minomarkt/shared/dates';

import { useClock } from '~/components/page/opening-status';

export function ShownYear({ year }: { readonly year: string }) {
    const moment = useClock();

    return moment === null ? year : dayOf(moment).slice(0, year.length);
}
