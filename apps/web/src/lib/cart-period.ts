import type { CartDays } from '@minomarkt/shared/cart-days';

function daysText(days: number): string {
    return days === 1 ? '1 dag' : `${days} dagen`;
}

export function cartPeriod({ cartDays, cartDaysAccount }: CartDays): string {
    return cartDays === cartDaysAccount
        ? daysText(cartDays)
        : `${daysText(cartDays)}, met een account ${daysText(cartDaysAccount)}`;
}
