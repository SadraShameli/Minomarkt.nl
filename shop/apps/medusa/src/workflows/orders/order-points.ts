import type {
    InferTypeOf,
    MedusaContainer,
    WorkflowTransaction,
} from '@medusajs/framework/types';
import {
    createStep,
    createWorkflow,
    StepResponse,
    transform,
    type WorkflowData,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';
import {
    pointsAfterRefund,
    pointsEarned,
    pointsSpent,
    readPointsRules,
} from '@minomarkt/money';
import { ProblemCode } from '@minomarkt/shared/problems';
import type { Moment } from '@minomarkt/shared/shapes/basics';
import type { PointsSettings } from '@minomarkt/shared/settings/points';
import { AlertKind } from '@minomarkt/shared/values/message-kinds';
import {
    OrderState,
    PointsKind,
    PointsState,
} from '@minomarkt/shared/values/order';
import { captureException } from '@sentry/bun';

import { SmallLock, underSmallLock } from '../../lib/locks.ts';
import { readProblem } from '../../lib/problem.ts';
import { POINTS_MODULE } from '../../modules/points/index.ts';
import type { PointsEntry } from '../../modules/points/models/points-entry.ts';
import {
    PointsCause,
    type PointsService,
} from '../../modules/points/service.ts';
import { raiseAlert } from '../messages/raise-alert.ts';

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

type PointsAlertKind =
    | typeof AlertKind.PointsFailed
    | typeof AlertKind.PointsNegative
    | typeof AlertKind.PointsShort
    | typeof AlertKind.PointsSkipped;

interface PointsAlert {
    readonly kind: PointsAlertKind;
    readonly subject: { readonly type: string; readonly id: string };
    readonly values: Readonly<Record<string, number | string>>;
}

interface SentAlert {
    readonly kind: PointsAlertKind;
    readonly transaction: WorkflowTransaction;
}

interface BookedPoints {
    readonly customerId: string;
    readonly orderId: string;
    readonly before: readonly Entry[];
    readonly sent: readonly SentAlert[];
}

const PENDING_STATES: ReadonlySet<OrderState> = new Set([
    OrderState.Received,
    OrderState.Preparing,
    OrderState.Ready,
]);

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
        if (kind === PointsKind.Earned || kind === PointsKind.Reversed) {
            earned += points;
            earnedAtMost =
                cause === PointsCause.StepBack
                    ? 0
                    : Math.max(earnedAtMost, earned);
        }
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
    const comesBack =
        isEnded || (state === OrderState.NotPickedUp && !isPaid);

    return {
        entitlement,
        earned:
            isEnded || (isPickedUp && isRefunded)
                ? afterEnd
                : isPickedUp
                  ? kept.earned
                  : 0,
        pending: PENDING_STATES.has(state) ? kept.earned : 0,
        spent: comesBack ? 0 : kept.spent,
    };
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
    const reverse = (amount: number): Promise<void> =>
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
        await reverse(position.earned - target.earned);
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

async function bookPoints(
    scope: MedusaContainer,
    points: PointsService,
    input: BookingInput,
    before: readonly Entry[],
): Promise<PointsAlert[]> {
    const { customerId, orderId, orderNumber } = input;
    const position = readPosition(before);
    const target = readTarget(input, position);
    await bookEarned(scope, points, input, before, position, target);
    const shortage = await bookSpent(
        scope,
        points,
        input,
        before,
        position,
        target.spent,
    );
    const alerts: PointsAlert[] = [];
    if (shortage) {
        alerts.push({
            kind: AlertKind.PointsShort,
            subject: {
                type: 'order',
                id: `${orderId}:${shortage.needed - shortage.available}`,
            },
            values: { orderId, orderNumber, ...shortage },
        });
    }
    const changed = lastChanged(before, await readEntries(points, input));
    const { balance } = await points.readBalance(customerId);
    if (changed && balance < 0) {
        alerts.push({
            kind: AlertKind.PointsNegative,
            subject: { type: 'customer', id: `${customerId}:${changed.id}` },
            values: { balance, customerId, orderId, orderNumber },
        });
    }
    return alerts;
}

function alertOfFailure(
    { cause, orderId, orderNumber }: BookingInput,
    error: unknown,
): PointsAlert {
    const isLockTaken = readProblem(error)?.code === ProblemCode.Busy;
    if (!isLockTaken) {
        captureException(
            new Error('The points of an order were not booked', {
                cause: error,
            }),
            { tags: { cause } },
        );
    }
    return {
        kind: isLockTaken ? AlertKind.PointsSkipped : AlertKind.PointsFailed,
        subject: { type: 'order', id: `${orderId}:${cause}` },
        values: { cause, orderId, orderNumber },
    };
}

function alertWorkflow(kind: PointsAlertKind) {
    return createWorkflow(
        `raise-${kind.replaceAll('_', '-')}`,
        (alert: WorkflowData<PointsAlert>) => {
            const subject = transform(
                { alert },
                (given) => given.alert.subject,
            );
            const values = transform({ alert }, (given) => given.alert.values);
            raiseAlert(kind, subject, values);
            return new WorkflowResponse(subject);
        },
    );
}

const ALERT_WORKFLOWS = {
    [AlertKind.PointsFailed]: alertWorkflow(AlertKind.PointsFailed),
    [AlertKind.PointsNegative]: alertWorkflow(AlertKind.PointsNegative),
    [AlertKind.PointsShort]: alertWorkflow(AlertKind.PointsShort),
    [AlertKind.PointsSkipped]: alertWorkflow(AlertKind.PointsSkipped),
} as const satisfies Readonly<Record<PointsAlertKind, unknown>>;

async function takeAlertsBack(
    scope: MedusaContainer,
    sent: readonly SentAlert[],
): Promise<void> {
    for (const { kind, transaction } of sent.toReversed()) {
        await ALERT_WORKFLOWS[kind](scope).cancel({ transaction });
    }
}

async function undoBooking(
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

export const settleOrderPoints = createStep(
    'settle-order-points',
    async (
        { customerId, ...order }: OrderPointsInput,
        { container },
    ): Promise<StepResponse<PointsAlertKind[], BookedPoints | null>> => {
        if (customerId === null) {
            return new StepResponse<PointsAlertKind[], BookedPoints | null>(
                [],
                null,
            );
        }
        const input: BookingInput = { ...order, customerId };
        const points = container.resolve<PointsService>(POINTS_MODULE);
        const before = await readEntries(points, input);
        const alerts = await bookPoints(
            container,
            points,
            input,
            before,
        ).catch((error: unknown) => [alertOfFailure(input, error)]);
        const sent: SentAlert[] = [];
        const booked = { customerId, orderId: input.orderId, before, sent };
        try {
            for (const alert of alerts) {
                const { transaction } = await ALERT_WORKFLOWS[alert.kind](
                    container,
                ).run({ input: alert });
                sent.push({ kind: alert.kind, transaction });
            }
        } catch (error) {
            await undoBooking(container, booked);
            throw error;
        }
        return new StepResponse<PointsAlertKind[], BookedPoints | null>(
            sent.map(({ kind }) => kind),
            booked,
        );
    },
    async (booked, { container }) => {
        if (booked) {
            await undoBooking(container, booked);
        }
    },
);
