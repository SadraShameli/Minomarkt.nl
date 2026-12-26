import type { MedusaContainer } from '@medusajs/framework/types';
import { ContainerRegistrationKeys } from '@medusajs/framework/utils';
import {
    createStep,
    StepResponse,
    transform,
    type WorkflowData,
} from '@medusajs/framework/workflows-sdk';
import { pointsSpent } from '@minomarkt/money';
import { ProblemCode } from '@minomarkt/shared/problems';
import type { Moment } from '@minomarkt/shared/shapes/basics';
import { AlertKind } from '@minomarkt/shared/values/message-kinds';
import {
    BookingState,
    CouponUseState,
    LatePayment,
    PickupTimeState,
    PointsKind,
    PointsState,
} from '@minomarkt/shared/values/order';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';
import { z } from 'zod';

import { personKeys } from '../../lib/person-key.ts';
import { readProblem } from '../../lib/problem.ts';
import { COUPONS_MODULE } from '../../modules/coupons/index.ts';
import type { CouponsService } from '../../modules/coupons/service.ts';
import { PICKUP_MODULE } from '../../modules/pickup/index.ts';
import type { PickupService } from '../../modules/pickup/service.ts';
import { type PickupRules, TimeRule } from '../../modules/pickup/times.ts';
import { POINTS_MODULE } from '../../modules/points/index.ts';
import {
    PointsCause,
    type PointsService,
} from '../../modules/points/service.ts';
import { readSettings } from '../../modules/system/settings/read.ts';
import { SubjectType } from '../messages/person-message.ts';
import { type OrderAlert, raiseOrderAlerts } from '../orders/alerts.ts';
import { readLines } from '../place/save-line-amounts.ts';
import { holdChoiceStock } from '../stock/choice-stock.ts';
import { holdDishStock } from '../stock/dish-stock.ts';

export interface TakeAgainInput {
    readonly orderId: string;
    readonly holdUntil: Date | Moment | null;
    readonly mayGoOver: boolean;
}

export type HoldOwner =
    | { readonly cartId: string; readonly orderId: null }
    | { readonly cartId: string | null; readonly orderId: string };

export interface PointsShortage {
    readonly needed: number;
    readonly available: number;
}

export interface TakenAgain {
    readonly orderId: string;
    readonly orderNumber: string;
    readonly late: LatePayment | null;
    readonly pointsShort: PointsShortage | null;
}

interface HeldRow {
    readonly id: string;
    readonly order_id: string | null;
    readonly hold_until: Date | Moment | null;
}

interface HeldPoints extends HeldRow {
    readonly cause: string;
    readonly point_value: number | null;
    readonly points: number;
}

interface HeldPlace extends HeldRow {
    readonly over_limit: boolean;
    readonly person: string | null;
}

export interface Holds {
    readonly coupons: readonly HeldRow[];
    readonly places: readonly HeldPlace[];
    readonly points: readonly HeldPoints[];
}

const HeldOrder = z.object({
    id: z.string(),
    display_id: z.number(),
    email: z.string().nullable(),
    customer: z
        .object({ id: z.string(), has_account: z.boolean() })
        .nullish(),
    shipping_address: z.object({ phone: z.string().nullable() }).nullish(),
    promotions: z
        .array(z.object({ id: z.string(), code: z.string() }).nullish())
        .nullish(),
});
type HeldOrder = z.infer<typeof HeldOrder>;

const CartOfOrder = z.array(z.object({ cart_id: z.string() }));

function rowsOf({ cartId, orderId }: HoldOwner) {
    if (orderId === null) {
        return [{ cart_id: cartId, order_id: null }];
    }
    return [
        { order_id: orderId },
        ...(cartId === null ? [] : [{ cart_id: cartId }]),
    ];
}

function dateOf(moment: Date | Moment | null): Date | null {
    return moment === null ? null : new Date(moment);
}

export async function readHolds(
    scope: MedusaContainer,
    owner: HoldOwner,
): Promise<Holds> {
    const $or = rowsOf(owner);
    const [places, coupons, points] = await Promise.all([
        scope
            .resolve<PickupService>(PICKUP_MODULE)
            .listPickupBookings({ $or, state: BookingState.Active }),
        scope
            .resolve<CouponsService>(COUPONS_MODULE)
            .listCouponUses({ $or, state: CouponUseState.Held }),
        scope
            .resolve<PointsService>(POINTS_MODULE)
            .listPointsEntries({ $or, state: PointsState.Held }),
    ]);
    return { coupons, places, points };
}

function idsAdded(
    before: readonly HeldRow[],
    now: readonly HeldRow[],
): string[] {
    const known = new Set(before.map(({ id }) => id));
    return now.flatMap(({ id }) => (known.has(id) ? [] : [id]));
}

export async function putHoldsBack(
    scope: MedusaContainer,
    owner: HoldOwner,
    before: Holds,
): Promise<void> {
    const now = await readHolds(scope, owner);
    await scope.resolve<PickupService>(PICKUP_MODULE).updatePickupBookings([
        ...idsAdded(before.places, now.places).map((id) => ({
            id,
            state: BookingState.Freed,
        })),
        ...before.places.map((place) => ({
            id: place.id,
            order_id: place.order_id,
            hold_until: dateOf(place.hold_until),
            over_limit: place.over_limit,
            person: place.person,
        })),
    ]);
    await scope.resolve<CouponsService>(COUPONS_MODULE).updateCouponUses([
        ...idsAdded(before.coupons, now.coupons).map((id) => ({
            id,
            state: CouponUseState.GivenBack,
            hold_until: null,
        })),
        ...before.coupons.map((use) => ({
            id: use.id,
            order_id: use.order_id,
            hold_until: dateOf(use.hold_until),
        })),
    ]);
    await scope.resolve<PointsService>(POINTS_MODULE).updatePointsEntries([
        ...idsAdded(before.points, now.points).map((id) => ({
            id,
            state: PointsState.Void,
            hold_until: null,
        })),
        ...before.points.map((entry) => ({
            id: entry.id,
            order_id: entry.order_id,
            hold_until: dateOf(entry.hold_until),
            cause: entry.cause,
            point_value: entry.point_value,
            points: entry.points,
        })),
    ]);
}

async function readOrder(
    scope: MedusaContainer,
    orderId: string,
): Promise<{ readonly cartId: string | null; readonly order: HeldOrder }> {
    const query = scope.resolve(ContainerRegistrationKeys.QUERY);
    const [{ data: orders }, { data: links }] = await Promise.all([
        query.graph(
            {
                entity: 'order',
                fields: [
                    'id',
                    'display_id',
                    'email',
                    'customer.id',
                    'customer.has_account',
                    'shipping_address.phone',
                    'promotions.id',
                    'promotions.code',
                ],
                filters: { id: orderId },
            },
            { throwIfKeyNotFound: true },
        ),
        query.graph({
            entity: 'order_cart',
            fields: ['cart_id'],
            filters: { order_id: orderId },
        }),
    ]);
    return {
        cartId: CartOfOrder.parse(links)[0]?.cart_id ?? null,
        order: HeldOrder.parse(orders[0]),
    };
}

async function takePlace(
    scope: MedusaContainer,
    { holdUntil, mayGoOver, orderId }: TakeAgainInput,
    cartId: string | null,
): Promise<LatePayment | null> {
    const service = scope.resolve<PickupService>(PICKUP_MODULE);
    if (cartId !== null) {
        await service.giveOrder(scope, cartId, orderId);
    }
    const owner = { orderId };
    const [last] = await service.listPickupBookings(
        { $or: rowsOf({ cartId, orderId }) },
        { order: { created_at: 'DESC' }, take: 1 },
    );
    if (last === undefined) {
        throw new Error(`Order ${orderId} never had a pickup place.`);
    }
    const rules: PickupRules = {
        pickup: await readSettings(SettingGroup.Pickup),
        hours: await readSettings(SettingGroup.Hours),
    };
    const time = { startsAt: last.starts_at, endsAt: last.ends_at };
    const held =
        holdUntil === null
            ? await service.keep(scope, owner)
            : await service.extend(scope, owner, holdUntil);
    const taken =
        held ??
        (await service.take(scope, {
            ...rules,
            owner,
            holdUntil,
            wanted: {
                rule: mayGoOver ? TimeRule.Any : TimeRule.Payable,
                ...time,
            },
            mayGoOver: mayGoOver ? { person: null } : null,
        }));
    if (!mayGoOver) {
        return null;
    }
    const state = await service.readState({
        ...rules,
        wanted: { rule: TimeRule.Later, ...time },
        leaveOut: owner,
    });
    if (state === PickupTimeState.NotOffered) {
        return LatePayment.Over;
    }
    return held === null && taken.over_limit ? LatePayment.Full : null;
}

export function isCouponGone(error: unknown): boolean {
    return readProblem(error)?.code === ProblemCode.CouponUnknown;
}

async function takeCoupons(
    scope: MedusaContainer,
    { holdUntil, mayGoOver, orderId }: TakeAgainInput,
    cartId: string | null,
    { customer, email, promotions, shipping_address: address }: HeldOrder,
): Promise<void> {
    const service = scope.resolve<CouponsService>(COUPONS_MODULE);
    const person = {
        customerId: customer?.has_account ? customer.id : null,
        ...personKeys({ email, phone: address?.phone }),
    };
    const coupons = (promotions ?? [])
        .filter((promotion) => promotion != null)
        .toSorted((one, other) => one.id.localeCompare(other.id));
    for (const { code, id: promotionId } of coupons) {
        try {
            await service.takeAgain(scope, {
                promotionId,
                orderId,
                cartId,
                code,
                person,
                holdUntil: dateOf(holdUntil),
                mayGoOverLimit: mayGoOver,
            });
        } catch (error) {
            if (!mayGoOver || !isCouponGone(error)) {
                throw error;
            }
        }
    }
}

async function takePoints(
    scope: MedusaContainer,
    { holdUntil, mayGoOver, orderId }: TakeAgainInput,
    cartId: string | null,
    { customer }: HeldOrder,
): Promise<PointsShortage | null> {
    const discountCents = (await readLines(scope, orderId)).reduce(
        (sum, { pointsCents }) => sum + pointsCents,
        0,
    );
    if (!customer?.has_account || discountCents === 0) {
        return null;
    }
    const service = scope.resolve<PointsService>(POINTS_MODULE);
    const [last] = await service.listPointsEntries(
        {
            customer_id: customer.id,
            kind: PointsKind.Redeemed,
            $or: rowsOf({ cartId, orderId }),
        },
        { order: { created_at: 'DESC' }, take: 1 },
    );
    const pointValueHundredths =
        last?.point_value ??
        (await readSettings(SettingGroup.Points)).pointValueHundredths;
    const needed = pointsSpent(discountCents, pointValueHundredths);
    const { shortBy } = await service.hold(scope, {
        customerId: customer.id,
        cartId,
        orderId,
        cause: mayGoOver ? PointsCause.LatePayment : PointsCause.Checkout,
        points: needed,
        pointValueHundredths,
        holdUntil: dateOf(holdUntil),
        mayGoBelowZero: mayGoOver,
    });
    return shortBy > 0 ? { needed, available: needed - shortBy } : null;
}

export const takeHoldsAgain = createStep(
    'take-holds-again',
    async (input: TakeAgainInput, { container }) => {
        const { orderId } = input;
        const { cartId, order } = await readOrder(container, orderId);
        const owner = { cartId, orderId };
        const before = await readHolds(container, owner);
        try {
            const late = await takePlace(container, input, cartId);
            await takeCoupons(container, input, cartId, order);
            const pointsShort = await takePoints(
                container,
                input,
                cartId,
                order,
            );
            return new StepResponse<
                TakenAgain,
                { owner: HoldOwner; before: Holds }
            >(
                {
                    orderId,
                    orderNumber: String(order.display_id),
                    late,
                    pointsShort,
                },
                { owner, before },
            );
        } catch (error) {
            await putHoldsBack(container, owner, before);
            throw error;
        }
    },
    async (taken, { container }) => {
        if (taken) {
            await putHoldsBack(container, taken.owner, taken.before);
        }
    },
);

export function alertsOfShortage({
    orderId,
    orderNumber,
    pointsShort,
}: TakenAgain): OrderAlert[] {
    return pointsShort === null
        ? []
        : [
              {
                  kind: AlertKind.PointsShort,
                  subject: {
                      type: SubjectType.Order,
                      id: orderId,
                      event: String(
                          pointsShort.needed - pointsShort.available,
                      ),
                  },
                  values: { orderId, number: orderNumber, ...pointsShort },
              },
          ];
}

export function takeAgain(
    input: WorkflowData<TakeAgainInput>,
): WorkflowData<TakenAgain> {
    const taken = takeHoldsAgain(input);
    const stock = transform({ input }, (given) => ({
        allowBackorder: given.input.mayGoOver,
        lines: null,
        orderId: given.input.orderId,
    }));
    holdDishStock(stock);
    holdChoiceStock(stock);
    raiseOrderAlerts(
        transform({ taken }, (given) => alertsOfShortage(given.taken)),
    ).config({ name: 'raise-points-short' });
    return taken;
}
