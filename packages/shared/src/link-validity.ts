import { LinkKind } from './values/people.ts';

const MINUTES_PER_HOUR = 60;
const MINUTES_PER_DAY = 24 * MINUTES_PER_HOUR;

export const LINK_MINUTES = {
    [LinkKind.SignIn]: 15,
    [LinkKind.EmailChange]: MINUTES_PER_HOUR,
    [LinkKind.EmailUndo]: 7 * MINUTES_PER_DAY,
    [LinkKind.SetPassword]: MINUTES_PER_DAY,
    [LinkKind.ClaimOrders]: MINUTES_PER_DAY,
    [LinkKind.Newsletter]: null,
    [LinkKind.Privacy]: MINUTES_PER_DAY,
    [LinkKind.StockAlert]: MINUTES_PER_DAY,
    [LinkKind.ShopMailbox]: MINUTES_PER_DAY,
} as const satisfies Readonly<Record<LinkKind, number | null>>;

export const PRIVACY_FILE_MINUTES = 7 * MINUTES_PER_DAY;

export const STAFF_INVITE_MINUTES = MINUTES_PER_DAY;

export const STAFF_PASSWORD_MINUTES = 15;

export interface Period {
    readonly count: number;
    readonly unit: 'days' | 'hours' | 'minutes';
}

export function periodOf(minutes: number): Period {
    if (minutes <= MINUTES_PER_HOUR) {
        return { count: minutes, unit: 'minutes' };
    }
    return minutes <= MINUTES_PER_DAY
        ? { count: minutes / MINUTES_PER_HOUR, unit: 'hours' }
        : { count: minutes / MINUTES_PER_DAY, unit: 'days' };
}

const DUTCH_UNITS: Readonly<Record<Period['unit'], string>> = {
    days: 'dagen',
    hours: 'uur',
    minutes: 'minuten',
};

export function validityText(minutes: number): string {
    const { count, unit } = periodOf(minutes);
    return `${count} ${DUTCH_UNITS[unit]}`;
}
