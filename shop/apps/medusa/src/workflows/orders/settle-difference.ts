import type {
    MedusaContainer,
    PaymentCollectionDTO,
} from '@medusajs/framework/types';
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
    createOrderPaymentCollectionWorkflow,
} from '@medusajs/medusa/core-flows';
import { toEuros } from '@minomarkt/money';
import { ProblemCode } from '@minomarkt/shared/problems';
import type { ChangeOrderInput } from '@minomarkt/shared/shapes/order';
import type { SendRefundInput } from '@minomarkt/shared/shapes/refund';
import { MessageKind } from '@minomarkt/shared/values/message-kinds';
import {
    OrderState,
    RefundSource,
    WayToPay,
} from '@minomarkt/shared/values/order';
import { ActorKind } from '@minomarkt/shared/values/people';

import { readProblem } from '../../lib/problem.ts';
import { SubjectType } from '../messages/person-message.ts';
import { queueMessage } from '../messages/queue-message.ts';
import { readAttempts } from '../payments/attempts.ts';
import {
    findOpenCollection,
    readCollections,
} from '../payments/medusa-payments.ts';
import { startPayment } from '../payments/start-payment.ts';
import { readOrderRecord } from '../payments/unpaid-order.ts';
import { receiveOrder } from '../place/finish-order.ts';
import {
    type OrderMoney,
    readOrderMoney,
} from '../place/read-order-money.ts';
import { saveRefundRecords } from '../refunds/save-refund-records.ts';
import { sendSavedRefunds, type SentRefund } from '../refunds/send-refund.ts';
import { readMessageOrder } from './order-messages.ts';
import { queuePaymentLink } from './queue-payment-link.ts';

export const Settlement = {
    Nothing: 'nothing',
    PayBack: 'pay_back',
    PayOnline: 'pay_online',
    Receive: 'receive',
} as const;

export type Settlement = (typeof Settlement)[keyof typeof Settlement];

interface OfOrder {
    readonly orderId: string;
}

interface DifferenceInput {
    readonly changeId: string;
    readonly input: ChangeOrderInput;
    readonly way: WayToPay;
}

interface SettlementPlan {
    readonly refundCents: number;
    readonly settlement: Settlement;
}

export interface OpenDifference {
    readonly changeId: string;
    readonly paysOnline: boolean;
    readonly refundIds: readonly string[];
}

export interface SettledDifference {
    readonly payAddress: string | null;
    readonly refunds: readonly SentRefund[];
}

interface CollectionPlan {
    readonly amount: string;
    readonly mustMake: boolean;
}

type SavedCollection = Pick<PaymentCollectionDTO, 'id' | 'status'> & {
    readonly amount: string;
};

const PAYMENT_CAN_FOLLOW: readonly (ProblemCode | undefined)[] = [
    ProblemCode.PaymentNotPossible,
    ProblemCode.PaymentUnanswered,
];

export function decideSettlement(
    state: OrderState,
    money: Pick<
        OrderMoney,
        'leftToRefundCents' | 'openCents' | 'owedDifferenceCents'
    >,
    way: WayToPay,
): SettlementPlan {
    const { leftToRefundCents, openCents, owedDifferenceCents } = money;
    const refundCents = Math.min(leftToRefundCents, owedDifferenceCents);
    if (refundCents > 0) {
        return { refundCents, settlement: Settlement.PayBack };
    }
    if (openCents <= 0) {
        return {
            refundCents: 0,
            settlement:
                state === OrderState.WaitingForPayment
                    ? Settlement.Receive
                    : Settlement.Nothing,
        };
    }
    return {
        refundCents: 0,
        settlement:
            way === WayToPay.Online
                ? Settlement.PayOnline
                : Settlement.Nothing,
    };
}

function readSavedCollections(
    scope: MedusaContainer,
    ids: readonly string[],
): Promise<PaymentCollectionDTO[]> {
    return ids.length === 0
        ? Promise.resolve([])
        : scope.resolve(Modules.PAYMENT).listPaymentCollections(
              { id: [...ids] },
              { select: ['id', 'amount', 'status'], take: ids.length },
          );
}

function savedCollections(
    collections: readonly PaymentCollectionDTO[],
): SavedCollection[] {
    return collections.map(({ amount, id, status }) => ({
        amount: String(amount),
        id,
        status,
    }));
}

async function putCollectionsBack(
    scope: MedusaContainer,
    before: readonly SavedCollection[],
): Promise<void> {
    const service = scope.resolve(Modules.PAYMENT);
    for (const { amount, id, status } of before) {
        await service.updatePaymentCollections(id, { amount, status });
    }
}

export const rememberCollections = createStep(
    'remember-payment-collections',
    async ({ orderId }: OfOrder, { container }) => {
        const ids = (await readCollections(container, orderId)).map(
            ({ id }) => id,
        );
        return new StepResponse(
            ids,
            savedCollections(await readSavedCollections(container, ids)),
        );
    },
    async (before, { container }) => {
        await putCollectionsBack(container, before ?? []);
    },
);

const matchCollection = createStep(
    'match-payment-collection',
    async ({ orderId }: OfOrder, { container }) => {
        const [{ openCents }, collections] = await Promise.all([
            readOrderMoney(container, orderId),
            readCollections(container, orderId),
        ]);
        const amount = toEuros(Math.max(0, openCents));
        const openIds = collections
            .filter((one) => findOpenCollection([one]) !== null)
            .map(({ id }) => id);
        const keptId = openCents > 0 ? openIds[0] : undefined;
        const service = container.resolve(Modules.PAYMENT);
        const before = savedCollections(
            await readSavedCollections(container, openIds),
        );
        for (const id of openIds) {
            await service.updatePaymentCollections(
                id,
                id === keptId
                    ? { amount }
                    : { status: PaymentCollectionStatus.CANCELED },
            );
        }
        const plan: CollectionPlan = {
            amount,
            mustMake: openCents > 0 && keptId === undefined,
        };
        return new StepResponse(plan, before);
    },
    async (before, { container }) => {
        await putCollectionsBack(container, before ?? []);
    },
);

const planSettlement = createStep(
    'plan-settlement',
    async (
        { input: { orderId }, way }: DifferenceInput,
        { container },
    ) => {
        const [{ state }, money] = await Promise.all([
            readOrderRecord(container, orderId),
            readOrderMoney(container, orderId),
        ]);
        return new StepResponse(decideSettlement(state, money, way));
    },
);

export function refundOfDifference(
    { actor, orderId }: ChangeOrderInput,
    changeId: string,
    amountCents: number,
): SendRefundInput {
    return {
        amountCents,
        changeId,
        orderId,
        person:
            actor.kind === ActorKind.Staff
                ? { id: actor.staffId, name: actor.name }
                : null,
        reason: '',
        source: RefundSource.Staff,
    };
}

export const bookDifference = createWorkflow(
    'book-difference-of-change',
    (given: WorkflowData<DifferenceInput>) => {
        const order = { orderId: given.input.orderId };
        const collection = matchCollection(order);
        when(
            'open-amount-has-no-collection',
            { collection },
            ({ collection: { mustMake } }) => mustMake,
        ).then(() => {
            createOrderPaymentCollectionWorkflow.runAsStep({
                input: transform({ collection, order }, (data) => ({
                    amount: Number(data.collection.amount),
                    order_id: data.order.orderId,
                })),
            });
        });
        const plan = planSettlement(given);
        when(
            'nothing-is-left-to-pay',
            { plan },
            (data) => data.plan.settlement === Settlement.Receive,
        ).then(() => {
            receiveOrder.runAsStep({
                input: transform({ given }, ({ given: { input } }) => ({
                    actor: input.actor,
                    channel: input.channel,
                    orderId: input.orderId,
                    paidAfterHold: false,
                })),
            });
        });
        const refundIds = when(
            'order-became-cheaper',
            { plan },
            (data) => data.plan.settlement === Settlement.PayBack,
        ).then(() =>
            saveRefundRecords(
                transform({ given, plan }, (data) =>
                    refundOfDifference(
                        data.given.input,
                        data.given.changeId,
                        data.plan.refundCents,
                    ),
                ),
            ),
        );
        return new WorkflowResponse(
            transform(
                { given, plan, refundIds },
                (data): OpenDifference => ({
                    changeId: data.given.changeId,
                    paysOnline:
                        data.plan.settlement === Settlement.PayOnline,
                    refundIds: data.refundIds ?? [],
                }),
            ),
        );
    },
);

const readChangedOrder = createStep(
    'read-changed-order',
    async ({ orderId }: OfOrder, { container }) =>
        new StepResponse(await readMessageOrder(container, orderId)),
);

const queueOrderDetails = createWorkflow(
    'queue-order-details',
    (input: WorkflowData<OfOrder & { readonly changeId: string }>) => {
        const order = readChangedOrder(input);
        const queued = queueMessage(
            transform({ input, order }, (given) => ({
                key: [
                    'order',
                    given.input.orderId,
                    MessageKind.OrderDetails,
                    given.input.changeId,
                ].join(':'),
                kind: MessageKind.OrderDetails,
                subject: { type: SubjectType.Order, id: given.input.orderId },
                values: { order: given.order.customer },
            })),
        );
        return new WorkflowResponse(queued);
    },
);

async function payOnline(
    scope: MedusaContainer,
    { actor, channel, key, orderId }: ChangeOrderInput,
): Promise<string | null> {
    let payAddress: string | null = null;
    try {
        const { result } = await startPayment(scope).run({
            input: {
                actor,
                cardToken: null,
                channel,
                key,
                method: null,
                orderId,
            },
        });
        ({ payAddress } = result);
    } catch (error) {
        if (!PAYMENT_CAN_FOLLOW.includes(readProblem(error)?.code)) {
            throw error;
        }
    }
    const [newest] = await readAttempts(scope, orderId);
    if (newest !== undefined) {
        await queuePaymentLink(scope).run({
            input: { attemptId: newest.id, isChange: true, orderId },
        });
    }
    return payAddress;
}

export async function settleDifference(
    scope: MedusaContainer,
    input: ChangeOrderInput,
    { changeId, paysOnline, refundIds }: OpenDifference,
): Promise<SettledDifference> {
    const { orderId } = input;
    const refunds = await sendSavedRefunds(scope, refundIds);
    const payAddress = paysOnline ? await payOnline(scope, input) : null;
    if (input.tellCustomer) {
        await queueOrderDetails(scope).run({ input: { changeId, orderId } });
    }
    return { payAddress, refunds };
}
