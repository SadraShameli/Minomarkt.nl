import type { MedusaContainer } from '@medusajs/framework/types';
import { ProblemCode } from '@minomarkt/shared/problems';
import type { ClockTime, Day, Id } from '@minomarkt/shared/shapes/basics';
import type { ChosenTime } from '@minomarkt/shared/shapes/cart-details';
import type { PickupForCart } from '@minomarkt/shared/shapes/checkout';
import type { PickupDay } from '@minomarkt/shared/shapes/pickup';
import { BookingState, PickupTimeState } from '@minomarkt/shared/values/order';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';

import { DISH_MODULE } from '~/modules/dish/index';
import type { DishService } from '~/modules/dish/service';
import { isHeld } from '~/modules/pickup/count';
import { PICKUP_MODULE } from '~/modules/pickup/index';
import type { PickupService } from '~/modules/pickup/service';
import { chosenTimeOf, type OfferedDay } from '~/modules/pickup/times';
import { readSettings } from '~/modules/system/settings/read';

export interface CartToPickUp {
    readonly cartId: Id;
    readonly dishNames: ReadonlyMap<Id, string>;
    readonly onCart: ChosenTime | null;
    readonly preferredTime: Promise<ClockTime | null>;
}

interface PreorderedDish {
    readonly dish: { readonly id: Id; readonly name: string };
    readonly day: Day;
}

async function readPreorders(
    scope: MedusaContainer,
    names: CartToPickUp['dishNames'],
): Promise<PreorderedDish[]> {
    if (names.size === 0) {
        return [];
    }
    const details = await scope
        .resolve<DishService>(DISH_MODULE)
        .listDishDetails(
            { product_id: [...names.keys()] },
            { select: ['id', 'preorder_day', 'product_id'] },
        );
    return details.flatMap(({ product_id, preorder_day }) =>
        preorder_day === null
            ? []
            : [
                  {
                      day: preorder_day,
                      dish: {
                          id: product_id,
                          name: names.get(product_id) ?? '',
                      },
                  },
              ],
    );
}

async function readHeld(
    pickup: PickupService,
    cartId: Id,
): Promise<ChosenTime | null> {
    const [booking] = await pickup.listPickupBookings(
        { cart_id: cartId, state: BookingState.Active },
        { select: ['id', 'ends_at', 'hold_until', 'starts_at', 'state'] },
    );
    return booking !== undefined && isHeld(booking, new Date())
        ? chosenTimeOf({
              startsAt: booking.starts_at,
              endsAt: booking.ends_at,
          })
        : null;
}

function isSameTime(one: ChosenTime, other: ChosenTime | null): boolean {
    return (
        one.day === other?.day &&
        one.start === other.start &&
        one.end === other.end
    );
}

function dayForSite(
    { day, opens, closes, times }: OfferedDay,
    held: ChosenTime | null,
): PickupDay {
    return {
        day,
        closed: false,
        opens,
        closes,
        times: times.map(({ start, end, startsAt, endsAt, state }) => ({
            start,
            end,
            startsAt: startsAt.toISOString(),
            endsAt: endsAt.toISOString(),
            state: isSameTime({ day, start, end }, held)
                ? PickupTimeState.Free
                : state,
            places: null,
        })),
        closing: null,
    };
}

function chooseStart(
    days: readonly PickupDay[],
    onCart: ChosenTime | null,
    preferred: ClockTime | null,
): ChosenTime | null {
    const free = days.flatMap(({ day, times }) =>
        times
            .filter(({ state }) => state === PickupTimeState.Free)
            .map(({ start, end }) => ({ day, start, end })),
    );
    return (
        free.find((time) => isSameTime(time, onCart)) ??
        free.find(({ start }) => start === preferred) ??
        free[0] ??
        null
    );
}

export async function offerPickup(
    scope: MedusaContainer,
    { cartId, dishNames, onCart, preferredTime }: CartToPickUp,
): Promise<PickupForCart> {
    const service = scope.resolve<PickupService>(PICKUP_MODULE);
    const [preorders, held, pickup, hours, preferred] = await Promise.all([
        readPreorders(scope, dishNames),
        readHeld(service, cartId),
        readSettings(SettingGroup.Pickup),
        readSettings(SettingGroup.Hours),
        preferredTime,
    ]);
    const onlyDay = preorders[0]?.day ?? null;
    const otherDay = preorders.find(({ day }) => day !== onlyDay);
    if (otherDay !== undefined) {
        return {
            days: [],
            held,
            start: null,
            problem: {
                code: ProblemCode.PreorderOtherDay,
                values: otherDay,
            },
        };
    }
    const offered = await service.readDays({
        pickup,
        hours,
        onlyDay,
        leaveOut: { cartId },
    });
    const days = offered.map((day) => dayForSite(day, held));
    const start = chooseStart(days, onCart, preferred);
    return {
        days,
        held,
        start,
        problem:
            start === null
                ? { code: ProblemCode.NoTimeLeft, values: {} }
                : null,
    };
}
