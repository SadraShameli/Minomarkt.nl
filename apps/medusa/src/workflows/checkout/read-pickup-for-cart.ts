import type { MedusaContainer } from '@medusajs/framework/types';
import { ProblemCode } from '@minomarkt/shared/problems';
import { ClockTime, type Day, type Id } from '@minomarkt/shared/shapes/basics';
import { CartNotes } from '@minomarkt/shared/shapes/cart';
import type { ChosenTime } from '@minomarkt/shared/shapes/cart-details';
import type { PickupForCart } from '@minomarkt/shared/shapes/checkout';
import type { PickupDay } from '@minomarkt/shared/shapes/pickup';
import { BookingState, PickupTimeState } from '@minomarkt/shared/values/order';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';
import { z } from 'zod';

import { takeTurns, type Turn } from '~/lib/do-each';
import { DISH_MODULE } from '~/modules/dish/index';
import type { DishService } from '~/modules/dish/service';
import { PEOPLE_MODULE } from '~/modules/people/index';
import type { PeopleService } from '~/modules/people/service';
import { isHeld } from '~/modules/pickup/count';
import { PICKUP_MODULE } from '~/modules/pickup/index';
import type { PickupService } from '~/modules/pickup/service';
import { chosenTimeOf, type OfferedDay } from '~/modules/pickup/times';
import { readSettings } from '~/modules/system/settings/read';

import { type AskedCart, requireOwnCart } from './own-cart';

const CART_FIELDS = [
    'metadata',
    'items.product_id',
    'items.product_title',
    'items.title',
] as const;

const CartWithDishes = z.object({
    items: z
        .array(
            z.object({
                product_id: z.string().nullish(),
                product_title: z.string().nullish(),
                title: z.string(),
            }),
        )
        .nullish(),
    metadata: z
        .object({ shop: CartNotes.pick({ pickup: true }).optional() })
        .nullish(),
});

export interface CartToPickUp extends AskedCart {
    readonly dishNames: ReadonlyMap<Id, string>;
    readonly onCart: ChosenTime | null;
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
        .listDishDetails({ product_id: [...names.keys()] });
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
    const [booking] = await pickup.listPickupBookings({
        cart_id: cartId,
        state: BookingState.Active,
    });
    return booking !== undefined && isHeld(booking, new Date())
        ? chosenTimeOf({
              startsAt: booking.starts_at,
              endsAt: booking.ends_at,
          })
        : null;
}

async function readPreferredTime(
    scope: MedusaContainer,
    customerId: Id | null,
): Promise<ClockTime | null> {
    if (customerId === null) {
        return null;
    }
    const [profile] = await scope
        .resolve<PeopleService>(PEOPLE_MODULE)
        .listCustomerProfiles({ customer_id: customerId });
    return ClockTime.safeParse(profile?.preferred_pickup_time).data ?? null;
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
    { cartId, customerId, dishNames, onCart }: CartToPickUp,
    turn: Turn = takeTurns(),
): Promise<PickupForCart> {
    const service = scope.resolve<PickupService>(PICKUP_MODULE);
    const [preorders, held, pickup, hours, preferred] = await Promise.all([
        turn(() => readPreorders(scope, dishNames)),
        turn(() => readHeld(service, cartId)),
        readSettings(SettingGroup.Pickup),
        readSettings(SettingGroup.Hours),
        turn(() => readPreferredTime(scope, customerId)),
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
    const offered = await turn(() =>
        service.readDays({
            pickup,
            hours,
            onlyDay,
            leaveOut: { cartId },
        }),
    );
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

export async function readPickupForCart(
    scope: MedusaContainer,
    question: AskedCart,
): Promise<PickupForCart> {
    const { items, metadata } = CartWithDishes.parse(
        await requireOwnCart(scope, question, CART_FIELDS),
    );
    return offerPickup(scope, {
        ...question,
        dishNames: new Map(
            (items ?? []).flatMap(({ product_id, product_title, title }) =>
                product_id
                    ? [[product_id, product_title ?? title] as const]
                    : [],
            ),
        ),
        onCart: metadata?.shop?.pickup ?? null,
    });
}
