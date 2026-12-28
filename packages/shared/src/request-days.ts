import * as z from 'zod/mini';

import { addDays, dayOf } from './dates.ts';
import type { Day } from './shapes/basics.ts';

const RealDay = z.iso.date();
const DATE_AS_TYPED = /^\d{2}\/\d{2}\/\d{4}$/;

export function dayOfTyped(typed: string): Day | null {
    const date = typed.trim();
    return DATE_AS_TYPED.test(date)
        ? (RealDay.safeParse(date.split('/').toReversed().join('-')).data ??
              null)
        : null;
}

export function firstRequestDay(): Day {
    return addDays(dayOf(new Date()), 1);
}
