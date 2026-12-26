import type { MedusaContainer } from '@medusajs/framework/types';
import { ContainerRegistrationKeys } from '@medusajs/framework/utils';
import { ProblemCode, type ShopProblem } from '@minomarkt/shared/problems';
import {
    ClockTime,
    type Day,
    type Id,
} from '@minomarkt/shared/shapes/basics';
import { CartNotes } from '@minomarkt/shared/shapes/cart';
import type { ChosenTime, PickupDay } from '@minomarkt/shared/shapes/pickup';
import { BookingState, PickupTimeState } from '@minomarkt/shared/values/order';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';
import { z } from 'zod';

import { throwProblem } from '../../lib/problem.ts';
import { DISH_MODULE } from '../../modules/dish/index.ts';
import type { DishService } from '../../modules/dish/service.ts';
import { PEOPLE_MODULE } from '../../modules/people/index.ts';
import type { PeopleService } from '../../modules/people/service.ts';
import { isHeld } from '../../modules/pickup/count.ts';
import { PICKUP_MODULE } from '../../modules/pickup/index.ts';
import type { PickupService } from '../../modules/pickup/service.ts';
import { chosenTimeOf, type OfferedDay } from '../../modules/pickup/times.ts';
import { readSettings } from '../../modules/system/settings/read.ts';

const AskedCart = z.object({
    customer: z
        .object({ id: z.string(), has_account: z.boolean() })
        .nullish(),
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
type AskedCart = z.infer<typeof AskedCart>;

export interface PickupQuestion {
    readonly cartId: Id;
    readonly customerId: Id | null;
}

export interface PickupForCart {
    readonly days: PickupDay[];
    readonly held: ChosenTime | null;
    readonly start: ChosenTime | null;
    readonly problem: ShopProblem | null;
}

interface PreorderedDish {
    readonly dish: { readonly id: Id; readonly name: string };
    readonly day: Day;
}

async function findCart(
    scope: MedusaContainer,
    { cartId, customerId }: PickupQuestion,
): Promise<AskedCart> {
    const { data } = await scope
        .resolve(ContainerRegistrationKeys.QUERY)
        .graph({
            entity: 'cart',
            fields: [
                'metadata',
                'customer.id',
                'customer.has_account',
                'items.product_id',
                'items.product_title',
                'items.title',
            ],
            filters: { id: cartId },
        });
    if (data[0] === undefined) {
        return throwProblem(ProblemCode.NotFound, {});
    }
    const cart = AskedCart.parse(data[0]);
    const isOfAnother =
        cart.customer?.has_account === true && cart.customer.id !== customerId;
    return isOfAnother ? throwProblem(ProblemCode.NotFound, {}) : cart;
}

async function readPreorders(
    scope: MedusaContainer,
    { items }: AskedCart,
): Promise<PreorderedDish[]> {
    const names = new Map(
        (items ?? []).flatMap(({ product_id, product_title, title }) =>
            product_id
                ? [[product_id, product_title ?? title] as const]
                : [],
        ),
    );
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

export async function readPickupForCart(
    scope: MedusaContainer,
    question: PickupQuestion,
): Promise<PickupForCart> {
    const { cartId, customerId } = question;
    const cart = await findCart(scope, question);
    const service = scope.resolve<PickupService>(PICKUP_MODULE);
    const [preorders, held] = await Promise.all([
        readPreorders(scope, cart),
        readHeld(service, cartId),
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
    const [pickup, hours, preferred] = await Promise.all([
        readSettings(SettingGroup.Pickup),
        readSettings(SettingGroup.Hours),
        readPreferredTime(scope, customerId),
    ]);
    const offered = await service.readDays({
        pickup,
        hours,
        onlyDay,
        leaveOut: { cartId },
    });
    const days = offered.map((day) => dayForSite(day, held));
    const start = chooseStart(
        days,
        cart.metadata?.shop?.pickup ?? null,
        preferred,
    );
    return {
        days,
        held,
        start,
        problem:
            start === null ? { code: ProblemCode.NoTimeLeft, values: {} } : null,
    };
}
