import { addDays, momentOf } from '@minomarkt/shared/dates';
import type { Dish, Preorder } from '@minomarkt/shared/shapes/catalogue';
import { DishAvailability } from '@minomarkt/shared/values/catalogue';

const MIDNIGHT = '00:00';

const ORDERABLE: readonly DishAvailability[] = [
    DishAvailability.Available,
    DishAvailability.PreorderOpen,
];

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
              orderUntil: (
                  orderUntil ?? momentOf(day, MIDNIGHT)
              ).toISOString(),
          };
}

function isPreorderOpen({ day, orderUntil }: Preorder, now: Date): boolean {
    return (
        now <= new Date(orderUntil) &&
        now < momentOf(addDays(day, 1), MIDNIGHT)
    );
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
    return ORDERABLE.includes(availability);
}
