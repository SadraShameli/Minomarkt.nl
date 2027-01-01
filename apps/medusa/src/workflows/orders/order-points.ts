import type { InferTypeOf, MedusaContainer } from '@medusajs/framework/types';
import { ContainerRegistrationKeys } from '@medusajs/framework/utils';
import { createStep, StepResponse } from '@medusajs/framework/workflows-sdk';
import {
    pointsAfterRefund,
    pointsEarned,
    pointsSpent,
    readPointsRules,
} from '@minomarkt/money';
import { captureError } from '@minomarkt/observability/logger';
import { ProblemCode } from '@minomarkt/shared/problems';
import type { PointsSettings } from '@minomarkt/shared/settings/points';
import type { Moment } from '@minomarkt/shared/shapes/basics';
import { AlertKind } from '@minomarkt/shared/values/message-kinds';
import {
    OrderState,
    PointsKind,
    PointsState,
} from '@minomarkt/shared/values/order';
import { TO_BE_PICKED_UP } from '@minomarkt/shared/values/order-steps';
import { z } from 'zod';

import { SmallLock, underSmallLock } from '~/lib/locks';
import { readProblem } from '~/lib/problem';
import { POINTS_MODULE } from '~/modules/points/index';
import type { PointsEntry } from '~/modules/points/models/points-entry';
import { PointsCause, type PointsService } from '~/modules/points/service';
import { SubjectType } from '~/workflows/messages/person-message';

import {
    type OrderAlert,
    sendAlerts,
    type SentAlert,
    takeAlertsBack,
} from './alerts';

const NamedCustomers = z.array(
    z.object({
        first_name: z.string().nullish(),
        last_name: z.string().nullish(),
    }),
);

type Entry = InferTypeOf<typeof PointsEntry>;

export interface OrderForPoints {
    readonly state: OrderState;
    readonly isPaidOnline: boolean;
    readonly totalCents: number;
    readonly refundedCents: number;
    readonly depositCents: number;
    readonly pointsDiscountCents: number;
}

export interface OrderPointsInput extends OrderForPoints {
    readonly orderId: string;
    readonly orderNumber: string;
    readonly customerId: string | null;
    readonly cause: PointsCause;
    readonly holdUntil: Date | Moment | null;
    readonly settings: PointsSettings;
}

type BookingInput = OrderPointsInput & { readonly customerId: string };

export interface PointsPosition {
    readonly earned: number;
    readonly earnedAtMost: number;
    readonly pending: number;
    readonly held: number;
    readonly spent: number;
    readonly pointValueHundredths: number | null;
}

export interface PointsTarget {
    readonly entitlement: number;
    readonly earned: number;
    readonly pending: number;
    readonly spent: number;
}

interface Shortage {
    readonly needed: number;
    readonly available: number;
}

export interface BookedPoints {
    readonly customerId: string;
    readonly orderId: string;
    readonly before: readonly Entry[];
    readonly sent: readonly SentAlert[];
}

const ENDED_STATES: ReadonlySet<OrderState> = new Set([
    OrderState.PaymentExpired,
    OrderState.CancelRequested,
    OrderState.Cancelled,
]);

export function readPosition(entriesInOrder: readonly Entry[]): PointsPosition {
    let earned = 0;
    let earnedAtMost = 0;
    let pending = 0;
    let held = 0;
    let spent = 0;
    let pointValueHundredths: number | null = null;
    for (const { cause, kind, point_value, points, state } of entriesInOrder) {
        if (kind === PointsKind.Redeemed) {
            pointValueHundredths ??= point_value;
        }
        if (state === PointsState.Pending) {
            pending += points;
        }
        if (state === PointsState.Held) {
            held -= points;
        }
        if (state !== PointsState.Final) {
            continue;
        }
        if (kind === PointsKind.Redeemed || kind === PointsKind.Restored) {
            spent -= points;
        }
        if (kind !== PointsKind.Earned && kind !== PointsKind.Reversed) {
            continue;
        }
        earned += points;
        earnedAtMost =
            cause === PointsCause.StepBack ? 0 : Math.max(earnedAtMost, earned);
    }
    return {
        earned,
        earnedAtMost,
        pending,
        held,
        spent,
        pointValueHundredths,
    };
}

export function readTarget(
    order: OrderForPoints & Pick<OrderPointsInput, 'cause' | 'settings'>,
    position: PointsPosition,
): PointsTarget {
    const { cause, refundedCents, settings, state, totalCents } = order;
    const isPickedUp = state === OrderState.PickedUp;
    const isPaid = order.isPaidOnline && totalCents > 0;
    const isRefunded = totalCents > 0 && refundedCents >= totalCents;
    const isEnded = ENDED_STATES.has(state);

    const newPoints = pointsEarned(
        totalCents - order.depositCents,
        readPointsRules(settings),
    );
    const earnsNothingNew = isPickedUp && cause === PointsCause.Refunded;
    const entitlement =
        isPickedUp && (position.earnedAtMost > 0 || earnsNothingNew)
            ? position.earnedAtMost
            : newPoints;

    const kept = pointsAfterRefund(
        {
            earned: entitlement,
            spent: pointsSpent(
                order.pointsDiscountCents,
                position.pointValueHundredths ?? settings.pointValueHundredths,
            ),
        },
        totalCents,
        refundedCents,
    );
    const afterEnd = settings.reverseOnCancel ? 0 : position.earned;
    const comesBack = isEnded || (state === OrderState.NotPickedUp && !isPaid);

    return {
        entitlement,
        earned:
            isEnded || (isPickedUp && isRefunded)
                ? afterEnd
                : isPickedUp
                  ? kept.earned
                  : 0,
        pending: TO_BE_PICKED_UP.includes(state) ? kept.earned : 0,
        spent: comesBack ? 0 : kept.spent,
    };
}

export function isSettled(
    position: PointsPosition,
    target: PointsTarget,
): boolean {
    return (
        position.held === 0 &&
        position.earned === target.earned &&
        position.pending === target.pending &&
        position.spent === target.spent
    );
}

function readEntries(
    points: PointsService,
    { customerId, orderId }: Pick<BookingInput, 'customerId' | 'orderId'>,
): Promise<Entry[]> {
    return points.listPointsEntries(
        { customer_id: customerId, order_id: orderId },
        { order: { created_at: 'ASC', id: 'ASC' } },
    );
}

function nextKey(
    { customerId, orderId }: BookingInput,
    entries: readonly Entry[],
    kind: PointsKind,
): string {
    const round = entries.filter((entry) => entry.kind === kind).length;
    return `order:${orderId}:${customerId}:${kind}:${round}`;
}

async function bookEarned(
    scope: MedusaContainer,
    points: PointsService,
    input: BookingInput,
    entries: readonly Entry[],
    position: PointsPosition,
    target: PointsTarget,
): Promise<void> {
    const { cause, customerId, orderId, settings } = input;
    const booking = { cause, customerId, orderId };
    const earn = (
        amount: number,
        state: typeof PointsState.Final | typeof PointsState.Pending,
    ): Promise<void> =>
        points.earn(scope, {
            ...booking,
            key: nextKey(input, entries, PointsKind.Earned),
            points: amount,
            state,
            expiry: settings,
        });
    const reverse = (amount: number | 'all'): Promise<void> =>
        points.reverse(scope, {
            ...booking,
            key: nextKey(input, entries, PointsKind.Reversed),
            points: amount,
        });

    if (target.earned > position.earned) {
        const isFirst = position.earnedAtMost === 0;
        await earn(
            isFirst ? target.entitlement : target.earned - position.earned,
            PointsState.Final,
        );
        if (isFirst && target.entitlement > target.earned) {
            await reverse(target.entitlement - target.earned);
        }
        return;
    }
    const isPendingRight = target.pending === position.pending;
    if (
        target.earned < position.earned ||
        (target.pending === 0 && !isPendingRight)
    ) {
        await reverse(
            target.earned === 0 ? 'all' : position.earned - target.earned,
        );
    }
    if (target.pending > 0 && !isPendingRight) {
        await earn(target.pending, PointsState.Pending);
    }
}

async function takePoints(
    scope: MedusaContainer,
    points: PointsService,
    input: BookingInput,
    position: PointsPosition,
    target: number,
): Promise<Shortage | null> {
    const { cause, customerId, holdUntil, orderId, settings } = input;
    const hold = (amount: number, mayGoBelowZero: boolean) =>
        points.hold(scope, {
            cartId: null,
            cause,
            customerId,
            holdUntil: holdUntil === null ? null : new Date(holdUntil),
            mayGoBelowZero,
            orderId,
            points: amount,
            pointValueHundredths:
                position.pointValueHundredths ?? settings.pointValueHundredths,
        });
    const needed = target - position.spent;
    try {
        const { shortBy } = await hold(
            target,
            cause === PointsCause.LatePayment || needed <= position.held,
        );
        return shortBy > 0 && needed > position.held
            ? { needed, available: needed - shortBy }
            : null;
    } catch (error) {
        const problem = readProblem(error);
        if (problem?.code !== ProblemCode.PointsTooFew) {
            throw error;
        }
        const available = problem.values.balance;
        await hold(position.spent + available, false);
        return { needed, available };
    }
}

async function bookSpent(
    scope: MedusaContainer,
    points: PointsService,
    input: BookingInput,
    entries: readonly Entry[],
    position: PointsPosition,
    target: number,
): Promise<Shortage | null> {
    const { cause, customerId, orderId, state } = input;
    const committed = position.spent + position.held;
    if (target < position.spent) {
        await points.giveBack(scope, {
            cartId: null,
            cause,
            customerId,
            key: nextKey(input, entries, PointsKind.Restored),
            orderId,
            points: committed - target,
        });
        return null;
    }
    const shortage =
        target === committed
            ? null
            : await takePoints(scope, points, input, position, target);
    if (target > position.spent && state !== OrderState.WaitingForPayment) {
        await points.finish(scope, { customerId, orderId });
    }
    return shortage;
}

function lastChanged(
    before: readonly Entry[],
    after: readonly Entry[],
): Entry | undefined {
    const states = new Map(before.map(({ id, state }) => [id, state]));
    return after.findLast(({ id, state }) => states.get(id) !== state);
}

async function readCustomerName(
    scope: MedusaContainer,
    customerId: string,
): Promise<string> {
    const { data } = await scope
        .resolve(ContainerRegistrationKeys.QUERY)
        .graph({
            entity: 'customer',
            fields: ['first_name', 'last_name'],
            filters: { id: customerId },
        });
    const [customer] = NamedCustomers.parse(data);
    return [customer?.first_name, customer?.last_name]
        .filter(Boolean)
        .join(' ');
}

async function alertsOfBalance(
    scope: MedusaContainer,
    points: PointsService,
    input: BookingInput,
    before: readonly Entry[],
): Promise<OrderAlert[]> {
    const { customerId, orderNumber } = input;
    const [entries, { balance }] = await Promise.all([
        readEntries(points, input),
        points.readBalance(customerId),
    ]);
    const changed = lastChanged(before, entries);
    return changed && balance < 0
        ? [
              {
                  kind: AlertKind.PointsNegative,
                  subject: {
                      type: SubjectType.Customer,
                      id: customerId,
                      event: changed.id,
                  },
                  values: {
                      balance,
                      customerId,
                      name: await readCustomerName(scope, customerId),
                      orderNumber,
                  },
              },
          ]
        : [];
}

export function alertsOfShortage(
    { orderId, orderNumber }: Pick<OrderPointsInput, 'orderId' | 'orderNumber'>,
    shortage: Shortage | null,
): OrderAlert[] {
    return shortage
        ? [
              {
                  kind: AlertKind.PointsShort,
                  subject: {
                      type: SubjectType.Order,
                      id: orderId,
                      event: String(shortage.needed - shortage.available),
                  },
                  values: { orderId, number: orderNumber, ...shortage },
              },
          ]
        : [];
}

function alertOfFailure(
    { cause, orderId, orderNumber }: BookingInput,
    booking: PointsKind,
    error: unknown,
): OrderAlert {
    const isLockTaken = readProblem(error)?.code === ProblemCode.Busy;
    if (!isLockTaken) {
        captureError(
            new Error('The points of an order were not booked', {
                cause: error,
            }),
            { fields: { booking, cause }, tag: 'points' },
        );
    }
    return {
        kind: isLockTaken ? AlertKind.PointsSkipped : AlertKind.PointsFailed,
        subject: { type: SubjectType.Order, id: orderId, event: cause },
        values: { booking, orderId, number: orderNumber },
    };
}

async function bookPoints(
    scope: MedusaContainer,
    points: PointsService,
    input: BookingInput,
    before: readonly Entry[],
): Promise<OrderAlert[]> {
    const position = readPosition(before);
    const target = readTarget(input, position);
    const isEarning =
        target.earned + target.pending >= position.earned + position.pending;
    const isSpending = target.spent >= position.spent + position.held;
    const attempt = (
        kind: PointsKind,
        work: () => Promise<OrderAlert[]>,
    ): Promise<OrderAlert[]> =>
        work().catch((error: unknown) => [alertOfFailure(input, kind, error)]);

    return [
        ...(await attempt(
            isEarning ? PointsKind.Earned : PointsKind.Reversed,
            async () => {
                await bookEarned(
                    scope,
                    points,
                    input,
                    before,
                    position,
                    target,
                );
                return [];
            },
        )),
        ...(await attempt(
            isSpending ? PointsKind.Redeemed : PointsKind.Restored,
            async () => {
                const shortage = await bookSpent(
                    scope,
                    points,
                    input,
                    before,
                    position,
                    target.spent,
                );
                return [
                    ...alertsOfShortage(input, shortage),
                    ...(await alertsOfBalance(scope, points, input, before)),
                ];
            },
        )),
    ];
}

async function undoPoints(
    scope: MedusaContainer,
    { before, sent, ...owner }: BookedPoints,
): Promise<void> {
    await takeAlertsBack(scope, sent);
    const points = scope.resolve<PointsService>(POINTS_MODULE);
    const lock = SmallLock.points(owner.customerId);
    await underSmallLock(scope, lock, async () => {
        const known = new Set(before.map(({ id }) => id));
        const added = (await readEntries(points, owner)).filter(
            ({ id, kind }) => !known.has(id) && kind !== PointsKind.Manual,
        );
        await points.deletePointsEntries(added.map(({ id }) => id));
        await points.updatePointsEntries(
            before.map((entry) => ({
                id: entry.id,
                cause: entry.cause,
                hold_until:
                    entry.hold_until === null
                        ? null
                        : new Date(entry.hold_until),
                point_value: entry.point_value,
                points: entry.points,
                state: entry.state,
            })),
        );
    });
}

async function settlePoints(
    scope: MedusaContainer,
    { customerId, ...order }: OrderPointsInput,
): Promise<BookedPoints | null> {
    if (customerId === null) {
        return null;
    }
    const input: BookingInput = { ...order, customerId };
    const points = scope.resolve<PointsService>(POINTS_MODULE);
    const before = await readEntries(points, input);
    const alerts = await bookPoints(scope, points, input, before);
    const booked = { customerId, orderId: input.orderId, before };
    try {
        return { ...booked, sent: await sendAlerts(scope, alerts) };
    } catch (error) {
        await undoPoints(scope, { ...booked, sent: [] });
        throw error;
    }
}

export async function settle(
    scope: MedusaContainer,
    input: OrderPointsInput,
): Promise<StepResponse<AlertKind[], BookedPoints | null>> {
    const booked = await settlePoints(scope, input);
    return new StepResponse(
        (booked?.sent ?? []).map(({ kind }) => kind),
        booked,
    );
}

export async function undoSettled(
    booked: BookedPoints | null | undefined,
    { container }: { container: MedusaContainer },
): Promise<void> {
    if (booked) {
        await undoPoints(container, booked);
    }
}

export const settleOrderPoints = createStep(
    'settle-order-points',
    (input: OrderPointsInput, { container }) => settle(container, input),
    undoSettled,
);
