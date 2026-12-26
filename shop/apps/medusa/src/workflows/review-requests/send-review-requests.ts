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
    MessageKind,
    MessageResult,
} from '@minomarkt/shared/values/message-kinds';
import { ReviewRequestState } from '@minomarkt/shared/values/people';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';
import { subDays } from 'date-fns';

import { SmallLock, underSmallLock } from '../../lib/locks.ts';
import { type OrderRow, readRecord } from '../../modules/orders/history.ts';
import { ORDERS_MODULE } from '../../modules/orders/index.ts';
import type { OrdersService } from '../../modules/orders/service.ts';
import { REVIEWS_MODULE } from '../../modules/reviews/index.ts';
import type { ReviewsService } from '../../modules/reviews/service.ts';
import { readSettings } from '../../modules/system/settings/read.ts';
import { SubjectType } from '../messages/person-message.ts';
import {
    MESSAGE_OFF,
    type QueueAnswer,
    queueMessage,
} from '../messages/queue-message.ts';
import { readCustomerOrder } from '../orders/read/customer-order.ts';
import {
    DAYS_AFTER_PICKUP,
    FINAL_STATES,
    judgeOrder,
    ReviewSkip,
} from './judge.ts';
import { dishesToReview, stopAddresses } from './review-links.ts';

export { ReviewSkip };

const LONGEST_DELAY_DAYS = 7;

export interface JudgedRequest {
    readonly emailKey: string | null;
    readonly orderId: string;
    readonly skip: ReviewSkip | null;
    readonly state: ReviewRequestState;
}

interface RequestToSettle {
    readonly now: string;
    readonly orderId: string;
}

const SKIP_OF_STATE: Readonly<
    Partial<Record<ReviewRequestState, ReviewSkip>>
> = {
    [ReviewRequestState.NoAddress]: ReviewSkip.NoAddress,
    [ReviewRequestState.HandedOverTogether]: ReviewSkip.HandedOverTogether,
    [ReviewRequestState.NoConsent]: ReviewSkip.NoConsent,
    [ReviewRequestState.Stopped]: ReviewSkip.Stopped,
};

function finalStateOf(skip: ReviewSkip): ReviewRequestState | null {
    return Object.hasOwn(FINAL_STATES, skip)
        ? FINAL_STATES[skip as keyof typeof FINAL_STATES]
        : null;
}

async function readFacts(
    scope: MedusaContainer,
    record: OrderRow,
    now: Date,
) {
    const [order, settings] = await Promise.all([
        readCustomerOrder(scope, record.order_id),
        readSettings(SettingGroup.Reviews),
    ]);
    return { now, order, record, settings };
}

export async function judgeReviewRequests(
    scope: MedusaContainer,
    now: Date,
): Promise<JudgedRequest[]> {
    const requests = await scope
        .resolve<ReviewsService>(REVIEWS_MODULE)
        .listReviewRequests(
            {
                due_at: {
                    $gte: subDays(now, DAYS_AFTER_PICKUP + LONGEST_DELAY_DAYS),
                    $lte: now,
                },
                state: Object.values(ReviewRequestState).filter(
                    (state) => state !== ReviewRequestState.Sent,
                ),
            },
            { order: { due_at: 'ASC' } },
        );
    const records = await scope
        .resolve<OrdersService>(ORDERS_MODULE)
        .listOrderRecords({
            order_id: requests.map(({ order_id: orderId }) => orderId),
        });
    const byOrder = new Map(
        records.map((record) => [record.order_id, record] as const),
    );
    const oldest = subDays(now, DAYS_AFTER_PICKUP);
    const judged: JudgedRequest[] = [];
    for (const { due_at: dueAt, order_id: orderId, state } of requests) {
        const record = byOrder.get(orderId);
        const pickedUpAt = record?.picked_up_at ?? dueAt;
        if (!record || pickedUpAt === null || pickedUpAt < oldest) {
            continue;
        }
        judged.push({
            emailKey: record.email_key,
            orderId,
            skip:
                state === ReviewRequestState.Planned
                    ? await judgeOrder(
                          scope,
                          await readFacts(scope, record, now),
                      )
                    : (SKIP_OF_STATE[state] ?? null),
            state,
        });
    }
    return judged;
}

async function isPlanned(
    scope: MedusaContainer,
    orderId: string,
): Promise<boolean> {
    const [request] = await scope
        .resolve<ReviewsService>(REVIEWS_MODULE)
        .listReviewRequests({ order_id: orderId }, { take: 1 });
    return request?.state === ReviewRequestState.Planned;
}

const prepareRequest = createStep(
    'prepare-review-request',
    async ({ now, orderId }: RequestToSettle, { container }) => {
        if (!(await isPlanned(container, orderId))) {
            return new StepResponse({ message: null, state: null });
        }
        const record = await readRecord(
            container.resolve<OrdersService>(ORDERS_MODULE),
            orderId,
        );
        const facts = await readFacts(container, record, new Date(now));
        const skip = await judgeOrder(container, facts);
        if (skip !== null) {
            return new StepResponse({
                message: null,
                state: finalStateOf(skip),
            });
        }
        const { order, settings } = facts;
        return new StepResponse({
            message: {
                key: `order:${orderId}:${MessageKind.ReviewRequest}`,
                kind: MessageKind.ReviewRequest,
                subject: { id: orderId, type: SubjectType.Order },
                values: {
                    ...stopAddresses(record.access_key),
                    againAddress: order.againAddress,
                    dishes: dishesToReview(order, record.access_key),
                    firstName: order.contact.firstName,
                    googleUrl: settings.googleUrl || null,
                    number: order.number,
                },
            },
            state: null,
        });
    },
);

export function stateAfter(
    answer: QueueAnswer | null,
): ReviewRequestState | null {
    switch (answer) {
        case null:
        case MESSAGE_OFF:
            return null;
        case MessageResult.NoAddress:
            return ReviewRequestState.NoAddress;
        default:
            return ReviewRequestState.Sent;
    }
}

const saveResult = createStep(
    'save-review-request-result',
    async (
        {
            now,
            orderId,
            state,
        }: RequestToSettle & { state: ReviewRequestState | null },
        { container },
    ) => {
        if (state === null) {
            return new StepResponse(state, null);
        }
        const reviews = container.resolve<ReviewsService>(REVIEWS_MODULE);
        const [request] = await reviews.listReviewRequests(
            { order_id: orderId },
            { take: 1 },
        );
        if (!request) {
            throw new Error(`Order ${orderId} has no review request`);
        }
        await reviews.updateReviewRequests({
            id: request.id,
            sent_at: state === ReviewRequestState.Sent ? new Date(now) : null,
            state,
        });
        return new StepResponse(state, request.id);
    },
    async (id, { container }) => {
        if (id) {
            await container
                .resolve<ReviewsService>(REVIEWS_MODULE)
                .updateReviewRequests({
                    id,
                    sent_at: null,
                    state: ReviewRequestState.Planned,
                });
        }
    },
);

const settleRequest = createWorkflow(
    'send-review-requests',
    (input: WorkflowData<RequestToSettle>) => {
        const prepared = prepareRequest(input);
        const answer = when(
            'customer-may-be-asked',
            { prepared },
            (given) => given.prepared.message !== null,
        ).then(() =>
            queueMessage(
                transform({ prepared }, (given) => {
                    if (given.prepared.message === null) {
                        throw new Error('Nobody may be asked.');
                    }
                    return given.prepared.message;
                }),
            ),
        );
        const state = saveResult(
            transform({ answer, input, prepared }, (given) => ({
                ...given.input,
                state:
                    given.prepared.state ?? stateAfter(given.answer ?? null),
            })),
        );
        return new WorkflowResponse(state);
    },
);

export async function sendReviewRequests(
    scope: MedusaContainer,
    now: Date = new Date(),
): Promise<Readonly<Record<string, number>>> {
    const planned = (await judgeReviewRequests(scope, now)).filter(
        ({ skip, state }) =>
            state === ReviewRequestState.Planned &&
            (skip === null || finalStateOf(skip) !== null),
    );
    const states: Record<string, number> = {};
    const faults: unknown[] = [];
    for (const { emailKey, orderId } of planned) {
        const settle = async () => {
            const { result } = await settleRequest(scope).run({
                input: { now: now.toISOString(), orderId },
            });
            return result;
        };
        try {
            const state =
                emailKey === null
                    ? await settle()
                    : await underSmallLock(
                          scope,
                          SmallLock.address(emailKey),
                          settle,
                      );
            const name = state ?? ReviewRequestState.Planned;
            states[name] = (states[name] ?? 0) + 1;
        } catch (fault) {
            faults.push(fault);
        }
    }
    if (faults.length > 0) {
        throw new AggregateError(faults, 'Not every request was handled');
    }
    return states;
}
