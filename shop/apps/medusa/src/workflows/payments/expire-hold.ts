import type { MedusaContainer } from '@medusajs/framework/types';
import {
    createStep,
    createWorkflow,
    StepResponse,
    transform,
    when,
    type WorkflowData,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';
import { emitEventStep } from '@medusajs/medusa/core-flows';
import { addMinutes, momentOf } from '@minomarkt/shared/dates';
import { ShopEvent } from '@minomarkt/shared/events';
import { ProblemCode } from '@minomarkt/shared/problems';
import type { ExpireHoldInput } from '@minomarkt/shared/shapes/order';
import type { ChosenTime } from '@minomarkt/shared/shapes/pickup';
import { AlertKind } from '@minomarkt/shared/values/message-kinds';
import {
    OrderState,
    PaymentOutcome,
    PaymentState,
} from '@minomarkt/shared/values/order';
import { ActorKind, Channel } from '@minomarkt/shared/values/people';

import { withCartLock, withOrderLock } from '../../lib/locks.ts';
import { readProblem, throwProblem } from '../../lib/problem.ts';
import { COUPONS_MODULE } from '../../modules/coupons/index.ts';
import type { CouponsService } from '../../modules/coupons/service.ts';
import {
    type OrderRow,
    readRecord,
    StepKind,
} from '../../modules/orders/history.ts';
import { ORDERS_MODULE } from '../../modules/orders/index.ts';
import type { OrdersService } from '../../modules/orders/service.ts';
import { PICKUP_MODULE } from '../../modules/pickup/index.ts';
import type { PickupService } from '../../modules/pickup/service.ts';
import { POINTS_MODULE } from '../../modules/points/index.ts';
import {
    PointsCause,
    type PointsService,
} from '../../modules/points/service.ts';
import { findOrderOfCart } from '../hooks/complete-cart.ts';
import { SubjectType } from '../messages/person-message.ts';
import {
    type OrderAlert,
    raiseOrderAlerts,
    sendAlerts,
} from '../orders/alerts.ts';
import {
    queueUnpaid,
    readMessageOrderStep,
} from '../orders/order-messages.ts';
import { settleOrderPoints } from '../orders/order-points.ts';
import { readOrderPoints } from '../orders/read-order-points.ts';
import { changeState } from '../place/change-state.ts';
import { readOrderMoney } from '../place/read-order-money.ts';
import { freePlaceAndCoupons } from '../refunds/free-holds.ts';
import { freeChoiceStock } from '../stock/choice-stock.ts';
import { freeDishStock } from '../stock/dish-stock.ts';
import {
    type AttemptRow,
    closeOneAttempt,
    isOpenAttempt,
    lookUpAttempt,
    readAttempts,
} from './attempts.ts';
import { askMollie } from './settle-payment.ts';
import { readHolds } from './take-again.ts';

const MINUTES_WITHOUT_ANSWER = 15;

interface OrderOfHold {
    readonly orderId: string;
}

interface AttemptOfHold extends OrderOfHold {
    readonly attemptId: string | null;
}

export const HoldEnd = {
    Expired: 'expired',
    Freed: 'freed',
    NotEnded: 'not_ended',
    NoAnswer: 'no_answer',
} as const;

export type HoldEnd = (typeof HoldEnd)[keyof typeof HoldEnd];

export function hasEnded(
    { hold_until: end, state }: Pick<OrderRow, 'hold_until' | 'state'>,
    now: Date,
): boolean {
    return (
        state === OrderState.WaitingForPayment &&
        end !== null &&
        new Date(end) <= now
    );
}

export function mayPayAgain(pickup: ChosenTime | null, now: Date): boolean {
    return pickup !== null && momentOf(pickup.day, pickup.start) > now;
}

export function isPaidButNotSettled({
    outcome,
    state,
}: Pick<AttemptRow, 'outcome' | 'state'>): boolean {
    return state === PaymentState.Paid && outcome === PaymentOutcome.None;
}

const closeForExpiry = createStep(
    { name: 'close-for-expiry', maxRetries: 0 },
    async ({ orderId }: OrderOfHold, { container }) => {
        const record = await readRecord(
            container.resolve<OrdersService>(ORDERS_MODULE),
            orderId,
        );
        if (!hasEnded(record, new Date())) {
            return new StepResponse({
                attemptId: null as string | null,
                canExpire: false,
                isPaid: false,
            });
        }
        const attempts = await readAttempts(container, orderId);
        let isPaid = attempts.some(isPaidButNotSettled);
        for (const attempt of attempts.filter(isOpenAttempt)) {
            const known =
                attempt.state === PaymentState.Creating
                    ? await lookUpAttempt(container, attempt)
                    : attempt;
            if (known.state === PaymentState.Creating) {
                throwProblem(ProblemCode.PaymentUnanswered, {});
            }
            const closed = await closeOneAttempt(container, known);
            isPaid ||= isPaidButNotSettled(closed);
        }
        return new StepResponse({
            attemptId: attempts[0]?.id ?? null,
            canExpire: !isPaid,
            isPaid,
        });
    },
);

const readPointsOfExpired = createStep(
    'read-points-of-expired-order',
    async ({ orderId }: OrderOfHold, { container }) =>
        new StepResponse(
            await readOrderPoints(
                container,
                orderId,
                PointsCause.PaymentExpired,
                OrderState.PaymentExpired,
            ),
        ),
);

const endHold = createWorkflow(
    'end-hold',
    (input: WorkflowData<AttemptOfHold>) => {
        const order = { orderId: input.orderId };
        const message = readMessageOrderStep({
            orderId: input.orderId,
            state: OrderState.PaymentExpired,
        });
        const points = readPointsOfExpired(order);
        freePlaceAndCoupons(order);
        settleOrderPoints(points);
        freeDishStock(order);
        freeChoiceStock(order);
        queueUnpaid(
            message,
            transform({ input, message }, (given) => ({
                attemptId: given.input.attemptId,
                isWanted: true,
                mayPay: mayPayAgain(given.message.customer.pickup, new Date()),
            })),
        );
        raiseOrderAlerts(
            transform({ message }, (given): OrderAlert[] => [
                {
                    kind: AlertKind.OrderCancelled,
                    subject: {
                        type: SubjectType.Order,
                        id: given.message.orderId,
                    },
                    values: { order: given.message.shop },
                },
            ]),
        );
        emitEventStep({ eventName: ShopEvent.OrderChanged, data: order });
        changeState({
            orderId: input.orderId,
            to: OrderState.PaymentExpired,
            kind: StepKind.Forward,
            actor: { kind: ActorKind.System },
            channel: Channel.System,
            cause: null,
            reason: null,
            seenState: null,
            holdUntil: null,
        });
        return new WorkflowResponse(input.orderId);
    },
);

const expireOrder = createWorkflow(
    'expire-hold',
    (input: WorkflowData<OrderOfHold>) => {
        const closed = withOrderLock(input.orderId, () => {
            const attempts = closeForExpiry(input);
            when(
                'hold-has-ended-unpaid',
                { attempts },
                (given) => given.attempts.canExpire,
            ).then(() => {
                endHold.runAsStep({
                    input: transform({ attempts, input }, (given) => ({
                        orderId: given.input.orderId,
                        attemptId: given.attempts.attemptId,
                    })),
                });
            });
            return attempts;
        });
        return new WorkflowResponse(closed);
    },
);

const freeCheckout = createStep(
    'free-checkout',
    async ({ cartId }: { cartId: string }, { container }) => {
        if ((await findOrderOfCart(container, cartId)) !== null) {
            return new StepResponse(false);
        }
        const { coupons, points } = await readHolds(container, {
            cartId,
            orderId: null,
        });
        const now = new Date();
        const ended = <Row extends { hold_until: Date | string | null }>(
            rows: readonly Row[],
        ): Row[] =>
            rows.filter(
                ({ hold_until: end }) => end !== null && new Date(end) <= now,
            );
        await container
            .resolve<PickupService>(PICKUP_MODULE)
            .freeEnded(container, { cartId });
        const couponService =
            container.resolve<CouponsService>(COUPONS_MODULE);
        const uses = await couponService.listCouponUses({
            id: ended(coupons).map(({ id }) => id),
        });
        for (const use of uses) {
            await couponService.giveBack(container, {
                promotionId: use.promotion_id,
                cartId,
            });
        }
        const pointsService = container.resolve<PointsService>(POINTS_MODULE);
        const entries = await pointsService.listPointsEntries({
            id: ended(points).map(({ id }) => id),
        });
        for (const entry of entries) {
            await pointsService.giveBack(container, {
                customerId: entry.customer_id,
                cartId,
                orderId: null,
                cause: PointsCause.PaymentExpired,
                key: `expire:${entry.id}`,
                points: 'all',
            });
        }
        return new StepResponse(true);
    },
);

const expireCheckout = createWorkflow(
    'expire-checkout',
    (input: WorkflowData<{ cartId: string }>) =>
        new WorkflowResponse(
            withCartLock(input.cartId, () => freeCheckout(input)),
        ),
);

async function tellNoAnswer(
    scope: MedusaContainer,
    orderId: string,
): Promise<void> {
    const record = await readRecord(
        scope.resolve<OrdersService>(ORDERS_MODULE),
        orderId,
    );
    const end = record.hold_until;
    if (
        end === null ||
        addMinutes(new Date(end), MINUTES_WITHOUT_ANSWER) > new Date()
    ) {
        return;
    }
    const { openCents } = await readOrderMoney(scope, orderId);
    await sendAlerts(scope, [
        {
            kind: AlertKind.PaymentCheck,
            subject: {
                type: SubjectType.Order,
                id: orderId,
                event: HoldEnd.NoAnswer,
            },
            values: {
                alert: AlertKind.PaymentCheck,
                orderId,
                number: String(record.visible_number),
                expectedCents: Math.max(0, openCents),
                received: null,
            },
        },
    ]);
}

async function expireOrderHold(
    scope: MedusaContainer,
    orderId: string,
): Promise<HoldEnd> {
    try {
        await askMollie(scope, orderId);
        const { result } = await expireOrder(scope).run({
            input: { orderId },
        });
        if (result.isPaid) {
            await askMollie(scope, orderId);
        }
        return result.canExpire ? HoldEnd.Expired : HoldEnd.NotEnded;
    } catch (error) {
        if (readProblem(error)?.code !== ProblemCode.PaymentUnanswered) {
            throw error;
        }
        await tellNoAnswer(scope, orderId);
        return HoldEnd.NoAnswer;
    }
}

export async function expireHold(
    scope: MedusaContainer,
    input: ExpireHoldInput,
): Promise<HoldEnd> {
    if ('orderId' in input) {
        return expireOrderHold(scope, input.orderId);
    }
    const { result: isFreed } = await expireCheckout(scope).run({ input });
    return isFreed ? HoldEnd.Freed : HoldEnd.NotEnded;
}
