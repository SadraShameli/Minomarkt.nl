import { tz } from '@date-fns/tz';
import {
    addDays as addDaysToMoment,
    addMinutes,
    format,
    parseISO,
    subHours,
} from 'date-fns';

import type { ClockTime, Day } from './shapes/basics.ts';

export const SHOP_TIME_ZONE = 'Europe/Amsterdam';

const inShop = { in: tz(SHOP_TIME_ZONE) };

export { addMinutes };

export function dayOf(moment: Date): Day {
    return format(moment, 'yyyy-MM-dd', inShop);
}

export function timeOf(moment: Date): ClockTime {
    return format(moment, 'HH:mm', inShop);
}

export function momentOf(day: Day, time: ClockTime): Date {
    const moment = new Date(parseISO(`${day}T${time}`, inShop).getTime());
    const hourEarlier = subHours(moment, 1);
    const comesTwice = timeOf(hourEarlier) === timeOf(moment);
    return comesTwice ? hourEarlier : moment;
}

export function addDays(day: Day, days: number): Day {
    return dayOf(addDaysToMoment(momentOf(day, '12:00'), days, inShop));
}
