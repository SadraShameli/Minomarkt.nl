import { addDays, dayOf } from './dates.ts';
import { Day } from './shapes/basics.ts';

const DATE_AS_TYPED = /^\d{2}\/\d{2}\/\d{4}$/;

export function dayOfTyped(typed: string): Day | null {
    const date = typed.trim();
    return DATE_AS_TYPED.test(date)
        ? (Day.safeParse(date.split('/').toReversed().join('-')).data ?? null)
        : null;
}

export function firstRequestDay(): Day {
    return addDays(dayOf(new Date()), 1);
}
