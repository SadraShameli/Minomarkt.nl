import { createHash } from 'node:crypto';

import type { InferTypeOf, MedusaContainer } from '@medusajs/framework/types';
import { generateEntityId } from '@medusajs/framework/utils';
import { createStep, StepResponse } from '@medusajs/framework/workflows-sdk';
import { addMinutes } from '@minomarkt/shared/dates';
import { localizedPath } from '@minomarkt/shared/locale-path';
import { ProblemCode } from '@minomarkt/shared/problems';
import { StoredLocale } from '@minomarkt/shared/shapes/locale';
import type { Locale } from '@minomarkt/shared/values/locale';
import {
    PaymentOutcome,
    type PaymentPurpose,
    PaymentState,
    PayMethod,
} from '@minomarkt/shared/values/order';

import { readEnvironment } from '~/environment';
import { throwProblem } from '~/lib/problem';
import {
    closePayment,
    createPayment,
    findPayment,
    MollieResult,
    readPayment,
} from '~/modules/mollie/client';
import {
    CardWallet,
    type PaymentAtMollie,
    validReferences,
} from '~/modules/mollie/schemas';
import type { OrderRow } from '~/modules/orders/history';
import { PAYMENTS_MODULE } from '~/modules/payments/index';
import type { MolliePayment } from '~/modules/payments/models/mollie-payment';
import type { PaymentsService } from '~/modules/payments/service';
import { orderAddresses } from '~/workflows/orders/order-addresses';

import { matchesPaymentAmount } from './decide-payment';

const ATTEMPT_ID = 'molpay';
const PRESS_HASH_LENGTH = 32;
const KEY_WORKS_MINUTES = 50;
const MAY_STILL_APPEAR_MINUTES = 2;

export type AttemptRow = InferTypeOf<typeof MolliePayment>;

export interface NewAttempt {
    readonly language?: Locale;
    readonly orderId: string;
    readonly amountCents: number;
    readonly method: PayMethod | null;
    readonly purpose: PaymentPurpose;
    readonly actionKey?: string;
    readonly cardToken?: string | null;
}

export const OPEN_ATTEMPTS: readonly PaymentState[] = [
    PaymentState.Creating,
    PaymentState.Open,
    PaymentState.Pending,
];

const AT_MOLLIE: readonly PaymentState[] = [
    PaymentState.Open,
    PaymentState.Pending,
];

const STAYS_REPLACED: ReadonlySet<PaymentState> = new Set([
    ...AT_MOLLIE,
    PaymentState.Paid,
]);

function dateOf(moment: string | null): Date | null {
    return moment === null ? null : new Date(moment);
}

function isOlderThan({ created_at }: AttemptRow, minutes: number): boolean {
    return addMinutes(new Date(created_at), minutes) <= new Date();
}

function serviceOf(scope: MedusaContainer): PaymentsService {
    return scope.resolve<PaymentsService>(PAYMENTS_MODULE);
}

export function readAttempts(
    scope: MedusaContainer,
    orderId: string,
): Promise<AttemptRow[]> {
    return serviceOf(scope).listMolliePayments(
        { order_id: orderId },
        { order: { attempt: 'DESC' } },
    );
}

export function isOpenAttempt({ outcome, state }: AttemptRow): boolean {
    return outcome === PaymentOutcome.None && OPEN_ATTEMPTS.includes(state);
}

export function isPaidButNotSettled({
    outcome,
    paid_at,
    state,
}: Pick<AttemptRow, 'outcome' | 'paid_at' | 'state'>): boolean {
    return (
        outcome === PaymentOutcome.None &&
        (state === PaymentState.Paid ||
            (state === PaymentState.Replaced && paid_at !== null))
    );
}

function attemptIdOfPress(orderId: string, token: string): string {
    const hash = createHash('sha256')
        .update(`${orderId}:${token}`)
        .digest('hex')
        .slice(0, PRESS_HASH_LENGTH);
    return `${ATTEMPT_ID}_${hash}`;
}

export function findSamePress(
    attempts: readonly AttemptRow[],
    orderId: string,
    cardToken: string | null,
    actionKey?: string,
): AttemptRow | undefined {
    const id = pressId(orderId, cardToken, actionKey);
    return attempts.find((attempt) => attempt.id === id);
}

function pressId(
    orderId: string,
    cardToken?: string | null,
    actionKey?: string,
): string | undefined {
    if (cardToken) {
        return attemptIdOfPress(orderId, cardToken);
    }
    return actionKey
        ? attemptIdOfPress(`action:${orderId}`, actionKey)
        : undefined;
}

function methodOf(
    { method }: AttemptRow,
    { method: paidWith, status }: PaymentAtMollie,
): PayMethod | null {
    const isWalletWithCard =
        status !== PaymentState.Paid &&
        paidWith === PayMethod.CreditCard &&
        CardWallet.safeParse(method).success;
    return isWalletWithCard ? method : (paidWith ?? method);
}

export async function saveAnswerOfMollie(
    scope: MedusaContainer,
    attempt: AttemptRow,
    payment: PaymentAtMollie,
): Promise<AttemptRow> {
    const { metadata } = payment;
    if (
        (attempt.mollie_id !== null && attempt.mollie_id !== payment.id) ||
        (metadata === null && attempt.mollie_id === null) ||
        !validReferences(metadata) ||
        (metadata !== null &&
            (metadata.orderId !== attempt.order_id ||
                metadata.attemptId !== attempt.id))
    ) {
        if (attempt.pay_address !== null) {
            await serviceOf(scope).updateMolliePayments({
                id: attempt.id,
                pay_address: null,
            });
        }
        throw new Error('Mollie payment references do not match the attempt');
    }
    const isReplaced =
        attempt.state === PaymentState.Replaced &&
        STAYS_REPLACED.has(payment.status);
    return serviceOf(scope).updateMolliePayments({
        id: attempt.id,
        mollie_id: payment.id,
        state: isReplaced ? PaymentState.Replaced : payment.status,
        method: methodOf(attempt, payment),
        pay_address:
            !isReplaced && matchesPaymentAmount(payment, attempt.amount_cents)
                ? payment.payAddress
                : null,
        made_at: dateOf(payment.createdAt),
        paid_at: dateOf(payment.paidAt),
        ended_at: isReplaced ? attempt.ended_at : dateOf(payment.endedAt),
    });
}

export function mayStillBePaid({ outcome, state }: AttemptRow): boolean {
    return (
        outcome === PaymentOutcome.None &&
        (OPEN_ATTEMPTS.includes(state) ||
            state === PaymentState.Paid ||
            state === PaymentState.Replaced)
    );
}

function endAttempt(
    scope: MedusaContainer,
    { id }: AttemptRow,
    state: PaymentState,
): Promise<AttemptRow> {
    return serviceOf(scope).updateMolliePayments({
        id,
        state,
        pay_address: null,
        ended_at: new Date(),
    });
}

export async function makeAttempt(
    scope: MedusaContainer,
    input: NewAttempt,
): Promise<AttemptRow> {
    const { actionKey, amountCents, cardToken, method, orderId, purpose } =
        input;
    const [last] = await readAttempts(scope, orderId);
    const id =
        pressId(orderId, cardToken, actionKey) ??
        generateEntityId(undefined, ATTEMPT_ID);
    return serviceOf(scope).createMolliePayments({
        id,
        order_id: orderId,
        language: input.language ?? null,
        attempt: (last?.attempt ?? 0) + 1,
        method,
        amount_cents: amountCents,
        purpose,
    });
}

export async function lookUpAttempt(
    scope: MedusaContainer,
    attempt: AttemptRow,
): Promise<AttemptRow> {
    const found = await findPayment(attempt.id, new Date(attempt.created_at));
    if (found.result === MollieResult.Done) {
        return saveAnswerOfMollie(scope, attempt, found.value);
    }
    return found.result === MollieResult.NotFound &&
        isOlderThan(attempt, MAY_STILL_APPEAR_MINUTES)
        ? endAttempt(scope, attempt, PaymentState.Failed)
        : attempt;
}

async function askForPayment(
    attempt: AttemptRow,
    order: OrderRow,
    cardToken: string | null,
) {
    const number = String(order.visible_number);
    const { address } = orderAddresses(number, order.access_key);
    const language = StoredLocale.parse(attempt.language ?? order.language);
    return createPayment({
        attemptId: attempt.id,
        orderId: order.order_id,
        orderNumber: number,
        amountCents: attempt.amount_cents,
        returnAddress: new URL(
            localizedPath(address, language),
            readEnvironment().SITE_ADDRESS,
        ).href,
        language,
        method: attempt.method,
        cardToken,
    });
}

export async function sendNewAttempt(
    scope: MedusaContainer,
    attempt: AttemptRow,
    order: OrderRow,
    cardToken: string | null,
): Promise<AttemptRow> {
    const answer = await askForPayment(attempt, order, cardToken);
    switch (answer.result) {
        case MollieResult.Done: {
            return saveAnswerOfMollie(scope, attempt, answer.value);
        }
        case MollieResult.Refused: {
            return endAttempt(scope, attempt, PaymentState.Failed);
        }
        case MollieResult.NoAnswer: {
            return attempt;
        }
    }
}

export async function repeatAttempt(
    scope: MedusaContainer,
    attempt: AttemptRow,
    order: OrderRow,
): Promise<AttemptRow> {
    if (
        attempt.method === PayMethod.CreditCard ||
        isOlderThan(attempt, KEY_WORKS_MINUTES)
    ) {
        return lookUpAttempt(scope, attempt);
    }
    const answer = await askForPayment(attempt, order, null);
    switch (answer.result) {
        case MollieResult.Done: {
            return saveAnswerOfMollie(scope, attempt, answer.value);
        }
        case MollieResult.Refused: {
            return lookUpAttempt(scope, attempt);
        }
        case MollieResult.NoAnswer: {
            return attempt;
        }
    }
}

export async function closeOneAttempt(
    scope: MedusaContainer,
    attempt: AttemptRow,
    forRetry = false,
): Promise<AttemptRow> {
    const known =
        attempt.mollie_id === null
            ? await lookUpAttempt(scope, attempt)
            : attempt;
    if (known.mollie_id === null) {
        if (forRetry && known.state !== PaymentState.Failed) {
            return throwProblem(ProblemCode.PaymentUnanswered, {});
        }
        return known.state === PaymentState.Failed
            ? known
            : endAttempt(scope, known, PaymentState.Replaced);
    }
    if (!OPEN_ATTEMPTS.includes(known.state)) {
        return known;
    }
    const closed = await closePayment(known.mollie_id);
    const answer =
        closed.result === MollieResult.Done
            ? closed
            : await readPayment(known.mollie_id);
    switch (answer.result) {
        case MollieResult.Done: {
            if (forRetry) {
                return saveAnswerOfMollie(scope, known, answer.value);
            }
            return AT_MOLLIE.includes(answer.value.status)
                ? endAttempt(scope, known, PaymentState.Replaced)
                : saveAnswerOfMollie(scope, known, answer.value);
        }
        case MollieResult.NoAnswer: {
            if (forRetry) {
                return throwProblem(ProblemCode.PaymentUnanswered, {});
            }
            return endAttempt(scope, known, PaymentState.Replaced);
        }
        case MollieResult.NotFound: {
            if (forRetry) {
                return throwProblem(ProblemCode.PaymentUnanswered, {});
            }
            return endAttempt(scope, known, PaymentState.Canceled);
        }
    }
}

export interface ClosedAttempts {
    readonly closedIds: readonly string[];
    readonly paidId: string | null;
}

export const closeAttempt = createStep(
    { name: 'close-attempt', maxRetries: 0 },
    async ({ orderId }: { orderId: string }, { container }) => {
        const open = (await readAttempts(container, orderId)).filter(
            isOpenAttempt,
        );
        const closed: AttemptRow[] = [];
        for (const attempt of open) {
            closed.push(await closeOneAttempt(container, attempt));
        }
        const answer: ClosedAttempts = {
            closedIds: closed.map(({ id }) => id),
            paidId:
                closed.find(({ state }) => state === PaymentState.Paid)?.id ??
                null,
        };
        return new StepResponse(answer);
    },
);
