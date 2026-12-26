import { dayOf, momentOf, timeOf } from '@minomarkt/shared/dates';
import { ClockTime, Day, type Moment } from '@minomarkt/shared/shapes/basics';

const BORDER = 'T';

export function toLocal(moment: Moment): string {
    const date = new Date(moment);
    return [dayOf(date), timeOf(date)].join(BORDER);
}

export function fromLocal(text: string): Moment | null {
    const [first, second] = text.split(BORDER);
    const day = Day.safeParse(first);
    const time = ClockTime.safeParse(second);
    return day.success && time.success
        ? momentOf(day.data, time.data).toISOString()
        : null;
}
