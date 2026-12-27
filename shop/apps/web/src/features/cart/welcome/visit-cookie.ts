import { type CartDays, daysOfCart } from '@minomarkt/shared/cart-days';

export const VISIT_COOKIE = '__Host-mino_welcome';

const SECONDS_IN_DAY = 86_400;

export function newVisit(
    days: CartDays,
    isSignedIn: boolean,
): {
    readonly secondsKept: number;
    readonly value: string;
} {
    return {
        secondsKept: daysOfCart(days, isSignedIn) * SECONDS_IN_DAY,
        value: crypto.randomUUID(),
    };
}
