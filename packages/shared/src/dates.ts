import { tz, tzOffset } from '@date-fns/tz';
import {
    addDays as addDaysToMoment,
    format,
    parseISO,
    subHours,
} from 'date-fns';

import type { ClockTime, Day } from './shapes/basics.ts';

export const SHOP_TIME_ZONE = 'Europe/Amsterdam';

const MINUTE_MS = 60_000;

const inShop = { in: tz(SHOP_TIME_ZONE) };

class ShopTime extends Date {
    private readonly clock: Date;

    public constructor(moment: Date | number | string) {
        super(moment);
        Object.setPrototypeOf(this, new.target.prototype);
        const aheadMs = tzOffset(SHOP_TIME_ZONE, this) * MINUTE_MS;
        this.clock = new Date(this.getTime() + aheadMs);
    }

    public override getDate(): number {
        return this.clock.getUTCDate();
    }

    public override getDay(): number {
        return this.clock.getUTCDay();
    }

    public override getFullYear(): number {
        return this.clock.getUTCFullYear();
    }

    public override getHours(): number {
        return this.clock.getUTCHours();
    }

    public override getMinutes(): number {
        return this.clock.getUTCMinutes();
    }

    public override getMonth(): number {
        return this.clock.getUTCMonth();
    }
}

export function shopTime(moment: Date | number | string): Date {
    return new ShopTime(moment);
}

export { addMinutes } from 'date-fns';

export function dayOf(moment: Date): Day {
    return format(moment, 'yyyy-MM-dd', { in: shopTime });
}

export function timeOf(moment: Date): ClockTime {
    return format(moment, 'HH:mm', { in: shopTime });
}

export function momentOf(day: Day, time: ClockTime): Date {
    const moment = new Date(parseISO(`${day}T${time}`, inShop));
    const hourEarlier = subHours(moment, 1);
    const comesTwice = timeOf(hourEarlier) === timeOf(moment);
    return comesTwice ? hourEarlier : moment;
}

export function addDays(day: Day, days: number): Day {
    return dayOf(addDaysToMoment(parseISO(`${day}T12:00:00Z`), days));
}
