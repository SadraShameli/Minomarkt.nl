import type { MedusaContainer } from '@medusajs/framework/types';
import {
    ContainerRegistrationKeys,
    Modules,
    PaymentCollectionStatus,
    PaymentSessionStatus,
} from '@medusajs/framework/utils';
import {
    createStep,
    createWorkflow,
    StepResponse,
    transform,
    when,
    type WorkflowData,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';
import { createPaymentSessionsWorkflow } from '@medusajs/medusa/core-flows';
import { toEuros } from '@minomarkt/money';
import { z } from 'zod';

import { MOLLIE_PROVIDER_ID } from '../../modules/mollie/index.ts';
import { PAYMENTS_MODULE } from '../../modules/payments/index.ts';
import type { PaymentsService } from '../../modules/payments/service.ts';

const Data = z.record(z.string(), z.unknown()).nullish();

const Collections = z.array(
    z.object({
        id: z.string(),
        status: z.enum(PaymentCollectionStatus),
        currency_code: z.string(),
        created_at: z.coerce.date(),
        payments: z.array(
            z.object({
                id: z.string(),
                provider_id: z.string(),
                amount: z.coerce.string(),
                captured_at: z.unknown(),
                canceled_at: z.unknown(),
                captures: z.array(z.object({ id: z.string() })),
            }),
        ),
        payment_sessions: z.array(
            z.object({
                id: z.string(),
                provider_id: z.string(),
                status: z.enum(PaymentSessionStatus),
                amount: z.coerce.string(),
                data: Data,
                payment: z.object({ id: z.string() }).nullish(),
            }),
        ),
    }),
);

export type PaymentCollection = z.infer<typeof Collections>[number];
export type PaymentAtMedusa = PaymentCollection['payments'][number];
export type SessionAtMedusa = PaymentCollection['payment_sessions'][number];

export interface AttemptOnSession {
    readonly attemptId: string;
    readonly orderId: string;
}

interface SessionBefore {
    readonly attemptId: string;
    readonly attemptSessionId: string | null;
    readonly currency: string;
    readonly session: SessionAtMedusa;
}

const ENDED: readonly PaymentCollectionStatus[] = [
    PaymentCollectionStatus.CANCELED,
    PaymentCollectionStatus.COMPLETED,
];

export async function readCollections(
    scope: MedusaContainer,
    orderId: string,
): Promise<PaymentCollection[]> {
    const { data } = await scope
        .resolve(ContainerRegistrationKeys.QUERY)
        .graph(
            {
                entity: 'order',
                fields: [
                    'payment_collections.id',
                    'payment_collections.status',
                    'payment_collections.currency_code',
                    'payment_collections.created_at',
                    'payment_collections.payments.id',
                    'payment_collections.payments.provider_id',
                    'payment_collections.payments.amount',
                    'payment_collections.payments.captured_at',
                    'payment_collections.payments.canceled_at',
                    'payment_collections.payments.captures.id',
                    'payment_collections.payment_sessions.id',
                    'payment_collections.payment_sessions.provider_id',
                    'payment_collections.payment_sessions.status',
                    'payment_collections.payment_sessions.amount',
                    'payment_collections.payment_sessions.data',
                    'payment_collections.payment_sessions.payment.id',
                ],
                filters: { id: orderId },
            },
            { throwIfKeyNotFound: true },
        );
    return Collections.parse(data[0]?.payment_collections ?? []).toSorted(
        (first, second) =>
            second.created_at.getTime() - first.created_at.getTime(),
    );
}

export function isCaptured(payment: PaymentAtMedusa): boolean {
    return Boolean(payment.captured_at) || payment.captures.length > 0;
}

export function findOpenCollection(
    collections: readonly PaymentCollection[],
): PaymentCollection | null {
    return (
        collections.find(
            ({ payments, status }) =>
                !ENDED.includes(status) &&
                !payments.some((payment) => !payment.canceled_at),
        ) ?? null
    );
}

export function canTakePayment(
    collections: readonly PaymentCollection[],
    willBeClosed: (payment: PaymentAtMedusa) => boolean,
): boolean {
    const afterClosing = collections.map((collection) => ({
        ...collection,
        payments: collection.payments.filter(
            (payment) => !willBeClosed(payment),
        ),
    }));
    return findOpenCollection(afterClosing) !== null;
}

function sessionOfMollie(
    collection: PaymentCollection,
): SessionAtMedusa | null {
    return (
        collection.payment_sessions.find(
            ({ payment, provider_id: provider }) =>
                provider === MOLLIE_PROVIDER_ID && !payment,
        ) ?? null
    );
}

const findSession = createStep(
    'find-session-of-mollie',
    async ({ orderId }: AttemptOnSession, { container }) => {
        const collection = findOpenCollection(
            await readCollections(container, orderId),
        );
        if (collection === null) {
            throw new Error(`Order ${orderId} has no open payment at Medusa.`);
        }
        return new StepResponse({
            collectionId: collection.id,
            hasSession: sessionOfMollie(collection) !== null,
        });
    },
);

async function restoreSession(
    scope: MedusaContainer,
    { attemptId, attemptSessionId, currency, session }: SessionBefore,
): Promise<void> {
    await scope.resolve(Modules.PAYMENT).updatePaymentSession({
        id: session.id,
        amount: session.amount,
        currency_code: currency,
        data: session.data ?? {},
        status: session.status,
    });
    await scope
        .resolve<PaymentsService>(PAYMENTS_MODULE)
        .updateMolliePayments({
            id: attemptId,
            payment_session_id: attemptSessionId,
        });
}

const saveSession = createStep(
    'save-session-of-mollie',
    async (
        {
            attemptId,
            collectionId,
            orderId,
        }: AttemptOnSession & { collectionId: string },
        { container },
    ) => {
        const payments = container.resolve<PaymentsService>(PAYMENTS_MODULE);
        const [attempt] = await payments.listMolliePayments(
            { id: attemptId },
            { take: 1 },
        );
        const collection = (await readCollections(container, orderId)).find(
            ({ id }) => id === collectionId,
        );
        const session = collection ? sessionOfMollie(collection) : null;
        if (!attempt || !collection || !session) {
            throw new Error(`Attempt ${attemptId} has no session at Medusa.`);
        }
        const before: SessionBefore = {
            attemptId,
            attemptSessionId: attempt.payment_session_id,
            currency: collection.currency_code,
            session,
        };
        const amount = toEuros(attempt.amount_cents);
        await container.resolve(Modules.PAYMENT).updatePaymentSession({
            id: session.id,
            amount,
            currency_code: collection.currency_code,
            data: {
                ...session.data,
                session_id: session.id,
                mollieId: attempt.mollie_id,
            },
            status: PaymentSessionStatus.PENDING_AUTHORIZATION,
        });
        await payments.updateMolliePayments({
            id: attemptId,
            payment_session_id: session.id,
        });
        return new StepResponse({ amount, sessionId: session.id }, before);
    },
    async (before, { container }) => {
        if (before) {
            await restoreSession(container, before);
        }
    },
);

function putAttemptOnSession(input: WorkflowData<AttemptOnSession>) {
    const found = findSession(input);
    when(
        'collection-has-no-session-of-mollie',
        { found },
        (given) => !given.found.hasSession,
    ).then(() => {
        createPaymentSessionsWorkflow.runAsStep({
            input: transform({ found }, (given) => ({
                payment_collection_id: given.found.collectionId,
                provider_id: MOLLIE_PROVIDER_ID,
            })),
        });
    });
    return saveSession(
        transform({ found, input }, (given) => ({
            ...given.input,
            collectionId: given.found.collectionId,
        })),
    );
}

export const attemptOnSession = createWorkflow(
    'put-attempt-on-session',
    (input: WorkflowData<AttemptOnSession>) =>
        new WorkflowResponse(putAttemptOnSession(input)),
);

export const cancelWaitingSessions = createStep(
    'cancel-waiting-sessions',
    async ({ orderId }: { orderId: string }, { container }) => {
        const service = container.resolve(Modules.PAYMENT);
        const waiting = (await readCollections(container, orderId)).flatMap(
            ({ currency_code: currency, payment_sessions: sessions }) =>
                sessions
                    .filter(
                        ({ payment, status }) =>
                            !payment &&
                            status ===
                                PaymentSessionStatus.PENDING_AUTHORIZATION,
                    )
                    .map((session) => ({
                        id: session.id,
                        amount: session.amount,
                        currency_code: currency,
                        data: session.data ?? {},
                    })),
        );
        for (const session of waiting) {
            await service.updatePaymentSession({
                ...session,
                status: PaymentSessionStatus.CANCELED,
            });
        }
        return new StepResponse(
            waiting.map(({ id }) => id),
            waiting,
        );
    },
    async (waiting, { container }) => {
        for (const session of waiting ?? []) {
            await container.resolve(Modules.PAYMENT).updatePaymentSession({
                ...session,
                status: PaymentSessionStatus.PENDING_AUTHORIZATION,
            });
        }
    },
);
