export interface CartDays {
    readonly cartDays: number;
    readonly cartDaysAccount: number;
}

export function daysOfCart(
    { cartDays, cartDaysAccount }: CartDays,
    hasAccount: boolean,
): number {
    return hasAccount ? cartDaysAccount : cartDays;
}
