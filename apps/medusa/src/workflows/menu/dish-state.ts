import { addDays, momentOf } from '@minomarkt/shared/dates';
import type { Dish, Preorder } from '@minomarkt/shared/shapes/catalogue';
import { DishAvailability } from '@minomarkt/shared/values/catalogue';

const MIDNIGHT = '00:00';

const ORDERABLE: ReadonlySet<DishAvailability> = new Set([
    DishAvailability.Available,
    DishAvailability.PreorderOpen,
]);

interface SwitchedRow<Back> {
    readonly available: Back | boolean;
    readonly off_until: Date | null;
}

export interface StateOfDish {
    readonly isOff: boolean;
    readonly preorder: Preorder | null;
    readonly priceCents: number | null;
}

export function preorderOf(
    day: string | null,
    orderUntil: Date | null,
): Preorder | null {
    return day === null
        ? null
        : {
              day,
              orderUntil: (orderUntil ?? momentOf(day, MIDNIGHT)).toISOString(),
          };
}

function endOfPreorderDay({ day }: Preorder): Date {
    return momentOf(addDays(day, 1), MIDNIGHT);
}

function isPreorderOpen(preorder: Preorder, now: Date): boolean {
    return (
        now <= new Date(preorder.orderUntil) && now < endOfPreorderDay(preorder)
    );
}

export function momentsOfPreorder(preorder: Preorder): Date[] {
    return [new Date(preorder.orderUntil), endOfPreorderDay(preorder)];
}

export function availableNow<Back>(
    { available, off_until }: SwitchedRow<Back>,
    back: Back,
    now: Date,
): Back | boolean {
    return available === false && off_until !== null && off_until <= now
        ? back
        : available;
}

export function availabilityOf(
    { isOff, preorder, priceCents }: StateOfDish,
    now: Date,
): DishAvailability {
    if (priceCents === null) {
        return DishAvailability.NoPrice;
    }
    if (preorder === null) {
        return isOff ? DishAvailability.SoldOut : DishAvailability.Available;
    }
    if (!isPreorderOpen(preorder, now)) {
        return DishAvailability.PreorderClosed;
    }
    return isOff
        ? DishAvailability.PreorderFull
        : DishAvailability.PreorderOpen;
}

export function isOrderable({
    availability,
}: Pick<Dish, 'availability'>): boolean {
    return ORDERABLE.has(availability);
}
