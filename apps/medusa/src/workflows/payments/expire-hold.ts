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
import {
    cancelOrderWorkflow,
    emitEventStep,
} from '@medusajs/medusa/core-flows';
import { addMinutes, momentOf } from '@minomarkt/shared/dates';
import { ShopEvent } from '@minomarkt/shared/events';
import { ProblemCode } from '@minomarkt/shared/problems';
import type { ChosenTime } from '@minomarkt/shared/shapes/cart-details';
import type { ExpireHoldInput } from '@minomarkt/shared/shapes/order';
import { AlertKind } from '@minomarkt/shared/values/message-kinds';
import {
    OrderState,
    PaymentOutcome,
    PaymentState,
} from '@minomarkt/shared/values/order';
import { ActorKind, Channel } from '@minomarkt/shared/values/people';

import { withCartLock, withOrderLock } from '~/lib/locks';
import { readProblem, throwProblem } from '~/lib/problem';
import { COUPONS_MODULE } from '~/modules/coupons/index';
import type { CouponsService } from '~/modules/coupons/service';
import { type OrderRow, StepKind } from '~/modules/orders/history';
import { PICKUP_MODULE } from '~/modules/pickup/index';
import type { PickupService } from '~/modules/pickup/service';
import { POINTS_MODULE } from '~/modules/points/index';
import { PointsCause, type PointsService } from '~/modules/points/service';
import { findOrderOfCart } from '~/workflows/cart/read-cart';
import { SubjectType } from '~/workflows/messages/person-message';
import {
    NEVER_RECEIVED,
    type OrderAlert,
    orderCancelledAlert,
    raiseOrderAlerts,
    sendAlerts,
} from '~/workflows/orders/alerts';
import {
    queueUnpaid,
    readMessageOrderStep,
} from '~/workflows/orders/order-messages';
import { settlePointsOf } from '~/workflows/orders/read-order-points';
import { withMoneyFirst } from '~/workflows/orders/whole-order';
import { changeState, readOrderRecord } from '~/workflows/place/change-state';
import { readOrderMoney } from '~/workflows/place/read-order-money';
import { freePlaceAndCoupons } from '~/workflows/refunds/free-holds';
import { freeChoiceStock } from '~/workflows/stock/choice-stock';
import { freeDishStock } from '~/workflows/stock/dish-stock';

import {
    type AttemptRow,
    closeOneAttempt,
    isOpenAttempt,
    lookUpAttempt,
    readAttempts,
} from './attempts';
import { askMollie } from './settle-payment';
import { readHolds } from './take-again';

const MINUTES_WITHOUT_ANSWER = 15;

interface OrderOfHold {
    readonly orderId: string;
}

interface AttemptOfHold extends OrderOfHold {
    readonly attemptId: string | null;
}

const HoldEnd = {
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
        const record = await readOrderRecord(container, orderId);
        if (!hasEnded(record, new Date())) {
            return new StepResponse({
                attemptId: null as string | null,
                canExpire: false,
                isPaid: false,
            });
        }
        const attempts = await readAttempts(container, orderId);
        let isPaid = attempts.some(isPaidButNotSettled);
        const open = attempts.filter(isOpenAttempt);
        for (const attempt of open) {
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

const endHold = createWorkflow(
    'end-hold',
    (input: WorkflowData<AttemptOfHold>) => {
        const order = { orderId: input.orderId };
        const message = readMessageOrderStep({
            orderId: input.orderId,
            state: OrderState.PaymentExpired,
        });
        freePlaceAndCoupons(order);
        settlePointsOf({
            ...order,
            cause: PointsCause.PaymentExpired,
            nextState: OrderState.PaymentExpired,
        });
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
                orderCancelledAlert(given.message, NEVER_RECEIVED),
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
        const closed = withMoneyFirst(input.orderId, () => {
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
        const couponService = container.resolve<CouponsService>(COUPONS_MODULE);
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
    const record = await readOrderRecord(scope, orderId);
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

export const freeLostOrder = createWorkflow(
    'free-lost-order',
    (input: WorkflowData<{ orderId: string }>) => {
        withOrderLock(input.orderId, () => {
            freeDishStock({ orderId: input.orderId });
            cancelOrderWorkflow.runAsStep({
                input: { order_id: input.orderId },
            });
        });
        return new WorkflowResponse(input.orderId);
    },
);
