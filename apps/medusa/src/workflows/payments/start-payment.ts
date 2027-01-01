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
import { paymentAddress } from '@minomarkt/shared/payment-address';
import { ProblemCode } from '@minomarkt/shared/problems';
import { StoredLocale } from '@minomarkt/shared/shapes/locale';
import type { StartPaymentInput } from '@minomarkt/shared/shapes/order';
import {
    OrderState,
    PaymentOutcome,
    PaymentPurpose,
    PaymentState,
    type PayMethod,
} from '@minomarkt/shared/values/order';

import { throwProblem } from '~/lib/problem';
import { contactLanguage } from '~/modules/orders/contact-language';
import { type OrderRow, readRecord } from '~/modules/orders/history';
import { ORDERS_MODULE } from '~/modules/orders/index';
import type { OrdersService } from '~/modules/orders/service';
import { withWholeOrder } from '~/workflows/orders/whole-order';
import { refuseOrder } from '~/workflows/place/change-state';
import { readOrderMoney } from '~/workflows/place/read-order-money';

import {
    type AttemptRow,
    closeOneAttempt,
    findSamePress,
    isOpenAttempt,
    isPaidButNotSettled,
    makeAttempt,
    readAttempts,
    repeatAttempt,
    sendNewAttempt,
} from './attempts';
import { attemptOnSession } from './medusa-payments';
import { hasLostHold } from './unpaid-order';

export interface PaymentToStart extends StartPaymentInput {
    readonly expectedOpenCents?: number;
    readonly placedForCents?: number;
}

export interface StartedPayment {
    readonly differentLanguage: boolean;
    readonly state: PaymentState;
    readonly attemptId: string;
    readonly payAddress: string | null;
}

interface WantedPayment {
    readonly language?: StartPaymentInput['language'];
    readonly amountCents: number;
    readonly method: PayMethod | null;
    readonly purpose: PaymentPurpose;
}

const PAYABLE_STATES: ReadonlySet<OrderState> = new Set([
    OrderState.WaitingForPayment,
    OrderState.Received,
    OrderState.Preparing,
    OrderState.Ready,
]);

const STARTED_STATES: ReadonlySet<PaymentState> = new Set([
    PaymentState.Open,
    PaymentState.Pending,
    PaymentState.Paid,
]);

export function isWanted(
    attempt: Pick<AttemptRow, 'amount_cents' | 'method' | 'state'>,
    { amountCents, method }: Pick<WantedPayment, 'amountCents' | 'method'>,
): boolean {
    if (attempt.state === PaymentState.Paid) {
        return true;
    }
    return (
        STARTED_STATES.has(attempt.state) &&
        attempt.amount_cents === amountCents &&
        (method === null || attempt.method === method)
    );
}

function isForAnotherCard(
    { state }: AttemptRow,
    cardToken: string | null,
): boolean {
    return cardToken !== null && state === PaymentState.Open;
}

function lacksLink(attempt: AttemptRow): boolean {
    return (
        attempt.state === PaymentState.Open &&
        paymentAddress(attempt.pay_address) === null
    );
}

export async function openAttempt(
    scope: MedusaContainer,
    order: OrderRow,
    wanted: WantedPayment,
    cardToken: string | null,
    isAlreadyPlaced = false,
    actionKey?: string,
): Promise<AttemptRow> {
    const attempts = await readAttempts(scope, order.order_id);
    const matches = (attempt: AttemptRow) =>
        isWanted(attempt, wanted) &&
        (wanted.language === undefined ||
            StoredLocale.parse(attempt.language ?? order.language) ===
                wanted.language);
    const paid = attempts.find(isPaidButNotSettled);
    if (paid) {
        return paid;
    }
    const samePress = findSamePress(
        attempts,
        order.order_id,
        cardToken,
        actionKey,
    );
    if (samePress) {
        if (
            samePress.amount_cents !== wanted.amountCents ||
            (wanted.method !== null && samePress.method !== wanted.method)
        ) {
            return throwProblem(ProblemCode.PaymentNotPossible, {});
        }
        if (!isAlreadyPlaced && lacksLink(samePress)) {
            return throwProblem(ProblemCode.PaymentNotPossible, {});
        }
        return samePress.state === PaymentState.Creating
            ? repeatAttempt(scope, samePress, order)
            : samePress;
    }
    for (const known of attempts.filter(isOpenAttempt)) {
        const attempt =
            known.state === PaymentState.Creating
                ? await repeatAttempt(scope, known, order)
                : known;
        if (
            isAlreadyPlaced ||
            attempt.state === PaymentState.Creating ||
            attempt.state === PaymentState.Pending ||
            (matches(attempt) &&
                !lacksLink(attempt) &&
                !isForAnotherCard(attempt, cardToken))
        ) {
            return attempt;
        }
        if (!isOpenAttempt(attempt)) {
            continue;
        }
        const closed = await closeOneAttempt(scope, attempt, true);
        if (closed.state === PaymentState.Open) {
            if (
                matches(closed) &&
                !lacksLink(closed) &&
                !isForAnotherCard(closed, cardToken)
            ) {
                return closed;
            }
            return throwProblem(ProblemCode.PaymentUnanswered, {});
        }
        if (
            closed.state === PaymentState.Paid ||
            closed.state === PaymentState.Pending
        ) {
            return closed;
        }
    }
    const attempt = await makeAttempt(scope, {
        ...wanted,
        actionKey,
        cardToken,
        orderId: order.order_id,
    });
    return sendNewAttempt(scope, attempt, order, cardToken);
}

export function isAsPlaced(
    attempts: readonly AttemptRow[],
    order: Pick<OrderRow, 'hold_until' | 'order_id' | 'state'>,
    openCents: number,
    {
        cardToken,
        method,
        placedForCents,
    }: Pick<PaymentToStart, 'cardToken' | 'method' | 'placedForCents'>,
): boolean {
    if (placedForCents === undefined) {
        return true;
    }
    const samePress = findSamePress(attempts, order.order_id, cardToken);
    return (
        placedForCents === openCents &&
        !hasLostHold(order, new Date()) &&
        attempts.every((attempt) =>
            cardToken === null
                ? isOpenAttempt(attempt) &&
                  attempt.amount_cents === openCents &&
                  attempt.method === method
                : attempt === samePress,
        )
    );
}

const openAttemptStep = createStep(
    { name: 'open-attempt', maxRetries: 0 },
    async (
        {
            cardToken,
            expectedOpenCents,
            key,
            language,
            method,
            orderId,
            placedForCents,
        }: PaymentToStart,
        { container },
    ) => {
        const orders = container.resolve<OrdersService>(ORDERS_MODULE);
        const [record, money, attempts] = await Promise.all([
            readRecord(orders, orderId),
            readOrderMoney(container, orderId),
            readAttempts(container, orderId),
        ]);
        if (
            !PAYABLE_STATES.has(record.state) ||
            money.openCents <= 0 ||
            (expectedOpenCents ?? money.openCents) !== money.openCents
        ) {
            return refuseOrder(container, orderId);
        }
        const placed = { cardToken, method, placedForCents };
        if (!isAsPlaced(attempts, record, money.openCents, placed)) {
            return throwProblem(ProblemCode.PaymentNotPossible, {});
        }
        const purpose = attempts.some(
            ({ outcome }) => outcome === PaymentOutcome.Booked,
        )
            ? PaymentPurpose.Difference
            : PaymentPurpose.Order;
        const requested = language ?? contactLanguage(record);
        const attempt = await openAttempt(
            container,
            record,
            {
                amountCents: money.openCents,
                language: requested,
                method,
                purpose,
            },
            cardToken,
            placedForCents !== undefined,
            key,
        );
        return new StepResponse({
            attemptId: attempt.id,
            differentLanguage:
                StoredLocale.parse(attempt.language ?? record.language) !==
                requested,
            payAddress: attempt.pay_address,
            state: isPaidButNotSettled(attempt)
                ? PaymentState.Paid
                : attempt.state,
            hasSession:
                record.state === OrderState.WaitingForPayment ||
                attempt.purpose === PaymentPurpose.Difference,
        });
    },
);

const requireStarted = createStep(
    'require-started-payment',
    async ({ state }: { state: PaymentState }) => {
        if (state === PaymentState.Creating) {
            throwProblem(ProblemCode.PaymentUnanswered, {});
        }
        if (!STARTED_STATES.has(state)) {
            throwProblem(ProblemCode.PaymentNotPossible, {});
        }
        return new StepResponse(state);
    },
);

export const startPayment = createWorkflow(
    'start-payment',
    (input: WorkflowData<PaymentToStart>) => {
        const attempt = withWholeOrder(input.orderId, () => {
            const opened = openAttemptStep(input);
            requireStarted(opened);
            when(
                'attempt-has-a-session',
                { opened },
                (given) =>
                    given.opened.hasSession &&
                    given.opened.state !== PaymentState.Paid,
            ).then(() => {
                attemptOnSession.runAsStep({
                    input: transform({ input, opened }, (given) => ({
                        attemptId: given.opened.attemptId,
                        orderId: given.input.orderId,
                    })),
                });
            });
            return opened;
        });
        return new WorkflowResponse(
            transform({ attempt }, (given): StartedPayment => ({
                state: given.attempt.state,
                attemptId: given.attempt.attemptId,
                differentLanguage: given.attempt.differentLanguage,
                payAddress: given.attempt.payAddress,
            })),
        );
    },
);
