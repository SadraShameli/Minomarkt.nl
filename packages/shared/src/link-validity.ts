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

export function validityText(minutes: number): string {
    if (minutes <= MINUTES_PER_HOUR) {
        return `${minutes} minuten`;
    }
    return minutes <= MINUTES_PER_DAY
        ? `${minutes / MINUTES_PER_HOUR} uur`
        : `${minutes / MINUTES_PER_DAY} dagen`;
}
