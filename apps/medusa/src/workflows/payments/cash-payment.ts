import type { MedusaContainer } from '@medusajs/framework/types';
import { Modules, PaymentCollectionStatus } from '@medusajs/framework/utils';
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
    cancelPaymentStep,
    capturePaymentWorkflow,
    markPaymentCollectionAsPaid,
} from '@medusajs/medusa/core-flows';
import { roundToCents } from '@minomarkt/money';
import type { Actor } from '@minomarkt/shared/shapes/staff';

import { PAYMENTS_MODULE } from '~/modules/payments/index';
import type { PaymentsService } from '~/modules/payments/service';
import { idOfActor } from '~/workflows/place/change-state';
import { CASH_PROVIDER_ID } from '~/workflows/place/payment-session';
import { readOrderMoney } from '~/workflows/place/read-order-money';

import {
    cancelWaitingSessions,
    findOpenCollection,
    isCaptured,
    type PaymentAtMedusa,
    type PaymentCollection,
    readCollections,
} from './medusa-payments';

interface OrderOfCash {
    readonly orderId: string;
}

export interface CollectCashInput extends OrderOfCash {
    readonly actor: Actor;
}

interface OpenCash {
    readonly collectionId: string;
    readonly paymentId: string;
}

export const CashWay = {
    Capture: 'capture',
    Collection: 'collection',
    OwnTable: 'own_table',
    Nothing: 'nothing',
} as const;

export type CashWay = (typeof CashWay)[keyof typeof CashWay];

interface CashPlan {
    readonly amountCents: number;
    readonly collectionId: string | null;
    readonly paymentId: string | null;
    readonly way: CashWay;
}

export function isOpenCash(payment: PaymentAtMedusa): boolean {
    return (
        payment.provider_id === CASH_PROVIDER_ID &&
        !payment.canceled_at &&
        !isCaptured(payment)
    );
}

function findOpenCash(collections: readonly PaymentCollection[]): OpenCash[] {
    return collections.flatMap(({ id, payments }) =>
        payments
            .filter(isOpenCash)
            .map((payment) => ({ collectionId: id, paymentId: payment.id })),
    );
}

const findCashToClose = createStep(
    'find-cash-to-close',
    async ({ orderId }: OrderOfCash, { container }) => {
        const open = findOpenCash(await readCollections(container, orderId));
        return new StepResponse({
            collectionIds: [
                ...new Set(open.map(({ collectionId }) => collectionId)),
            ],
            paymentIds: open.map(({ paymentId }) => paymentId),
        });
    },
);

async function setNotPaid(
    scope: MedusaContainer,
    collectionIds: readonly string[],
): Promise<void> {
    const payments = scope.resolve(Modules.PAYMENT);
    for (const id of collectionIds) {
        await payments.updatePaymentCollections(id, {
            status: PaymentCollectionStatus.NOT_PAID,
        });
    }
}

const requireClosedCash = createStep(
    'require-closed-cash',
    async (
        {
            collectionIds,
            orderId,
        }: OrderOfCash & { collectionIds: readonly string[] },
        { container },
    ) => {
        const open = findOpenCash(await readCollections(container, orderId));
        if (open.length > 0) {
            throw new Error(`Order ${orderId} still has a cash payment.`);
        }
        await setNotPaid(container, collectionIds);
        return new StepResponse(collectionIds);
    },
);

export function closeCashPayment(input: WorkflowData<OrderOfCash>): void {
    const found = findCashToClose(input);
    when(
        'order-has-open-cash',
        { found },
        (given) => given.found.paymentIds.length > 0,
    ).then(() => {
        cancelPaymentStep({ paymentIds: found.paymentIds });
        requireClosedCash({
            collectionIds: found.collectionIds,
            orderId: input.orderId,
        });
    });
}

export function chooseCashWay(
    collections: readonly PaymentCollection[],
    openCents: number,
    standingPaymentIds: readonly string[],
): CashPlan {
    const plan = {
        amountCents: openCents,
        collectionId: null,
        paymentId: null,
    };
    if (openCents <= 0) {
        return { ...plan, amountCents: 0, way: CashWay.Nothing };
    }
    const payments = collections.flatMap((collection) => collection.payments);
    const recorded = payments.find(
        (payment) =>
            payment.provider_id === CASH_PROVIDER_ID &&
            isCaptured(payment) &&
            !standingPaymentIds.includes(payment.id),
    );
    if (recorded) {
        return { ...plan, paymentId: recorded.id, way: CashWay.OwnTable };
    }
    const open = payments.find(
        (payment) =>
            isOpenCash(payment) && roundToCents(payment.amount) === openCents,
    );
    if (open) {
        return { ...plan, paymentId: open.id, way: CashWay.Capture };
    }
    const collection = findOpenCollection(collections);
    if (collection === null) {
        throw new Error('Medusa has no open payment for this cash.');
    }
    return {
        ...plan,
        collectionId: collection.id,
        way: CashWay.Collection,
    };
}

const planCash = createStep(
    'plan-cash',
    async ({ orderId }: CollectCashInput, { container }) => {
        const [{ openCents }, collections, standing] = await Promise.all([
            readOrderMoney(container, orderId),
            readCollections(container, orderId),
            container
                .resolve<PaymentsService>(PAYMENTS_MODULE)
                .listCashPayments({
                    order_id: orderId,
                    taken_back_at: null,
                }),
        ]);
        return new StepResponse(
            chooseCashWay(
                collections,
                openCents,
                standing.map((row) => row.payment_id),
            ),
        );
    },
);

const openCollectionForCash = createStep(
    'open-collection-for-cash',
    async ({ collectionId }: { collectionId: string }, { container }) => {
        await setNotPaid(container, [collectionId]);
        return new StepResponse(collectionId);
    },
);

const saveCash = createStep(
    'save-cash-payment',
    async (
        {
            actor,
            amountCents,
            orderId,
            paymentId,
        }: CollectCashInput & { amountCents: number; paymentId: string },
        { container },
    ) => {
        const row = await container
            .resolve<PaymentsService>(PAYMENTS_MODULE)
            .createCashPayments({
                order_id: orderId,
                payment_id: paymentId,
                amount_cents: amountCents,
                received_at: new Date(),
                person: idOfActor(actor),
            });
        return new StepResponse(row.id, row.id);
    },
    async (id, { container }) => {
        if (id) {
            await container
                .resolve<PaymentsService>(PAYMENTS_MODULE)
                .deleteCashPayments(id);
        }
    },
);

function required(id: string | null | undefined): string {
    if (!id) {
        throw new Error('This cash has no payment at Medusa.');
    }
    return id;
}

export function collectCash(
    input: WorkflowData<CollectCashInput>,
): WorkflowData<CashPlan> {
    const plan = planCash(input);
    const person = transform(
        { input },
        (given) => idOfActor(given.input.actor) ?? undefined,
    );
    when(
        'cash-was-agreed',
        { plan },
        (given) => given.plan.way === CashWay.Capture,
    ).then(() => {
        capturePaymentWorkflow.runAsStep({
            input: transform({ person, plan }, (given) => ({
                payment_id: required(given.plan.paymentId),
                captured_by: given.person,
            })),
        });
    });
    const marked = when(
        'cash-for-open-amount',
        { plan },
        (given) => given.plan.way === CashWay.Collection,
    ).then(() => {
        cancelWaitingSessions({ orderId: input.orderId });
        const collectionId = transform({ plan }, (given) =>
            required(given.plan.collectionId),
        );
        openCollectionForCash({ collectionId });
        return markPaymentCollectionAsPaid.runAsStep({
            input: {
                order_id: input.orderId,
                payment_collection_id: collectionId,
                captured_by: person,
            },
        });
    });
    when(
        'cash-is-collected',
        { plan },
        (given) => given.plan.way !== CashWay.Nothing,
    ).then(() => {
        saveCash(
            transform({ input, marked, plan }, (given) => ({
                ...given.input,
                amountCents: given.plan.amountCents,
                paymentId: required(given.plan.paymentId ?? given.marked?.id),
            })),
        );
    });
    return plan;
}

export const recordCash = createWorkflow(
    'record-cash',
    (input: WorkflowData<CollectCashInput>) =>
        new WorkflowResponse(collectCash(input)),
);
