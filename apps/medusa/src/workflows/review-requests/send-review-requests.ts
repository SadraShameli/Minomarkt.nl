import type { MedusaContainer } from '@medusajs/framework/types';
import { ContainerRegistrationKeys } from '@medusajs/framework/utils';
import {
    createStep,
    createWorkflow,
    StepResponse,
    transform,
    when,
    type WorkflowData,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';
import { captureError } from '@minomarkt/observability/logger';
import {
    MessageKind,
    MessageResult,
} from '@minomarkt/shared/values/message-kinds';
import { ReviewRequestState } from '@minomarkt/shared/values/people';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';
import { subDays } from 'date-fns';
import { z } from 'zod';

import { settleTogether } from '~/lib/do-each';
import { SmallLock, underSmallLock } from '~/lib/locks';
import { textOrNull } from '~/lib/text-or-null';
import { contactLanguage } from '~/modules/orders/contact-language';
import type { OrderRow } from '~/modules/orders/history';
import { ORDERS_MODULE } from '~/modules/orders/index';
import type { OrdersService } from '~/modules/orders/service';
import { REVIEWS_MODULE } from '~/modules/reviews/index';
import type { ReviewsService } from '~/modules/reviews/service';
import { readSettings } from '~/modules/system/settings/read';
import { SubjectType } from '~/workflows/messages/person-message';
import {
    MESSAGE_OFF,
    NO_MAIL_ROOM,
    type QueueAnswer,
    queueMessage,
    type QueueMessageInput,
} from '~/workflows/messages/queue-message';
import { asCustomerRead } from '~/workflows/orders/read/as-customer-read';
import { readCustomerOrder } from '~/workflows/orders/read/customer-order';
import { readOrderRecord } from '~/workflows/place/change-state';

import {
    dishesToReview,
    FINAL_STATES,
    judgeOrder,
    ReviewSkip,
    stopAddresses,
} from './judge';
import { planReviewRequest } from './plan-review-request';

export { ReviewSkip } from './judge';

const DAYS_AFTER_DUE = 7;

const OrdersWithEmail = z.array(
    z.object({ email: z.string().nullish(), id: z.string() }),
);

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

interface PreparedRequest {
    readonly message: QueueMessageInput | null;
    readonly state: ReviewRequestState | null;
}

const SKIP_OF_STATE: Readonly<Partial<Record<ReviewRequestState, ReviewSkip>>> =
    {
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

async function readFacts(scope: MedusaContainer, record: OrderRow, now: Date) {
    const [dutch, settings] = await Promise.all([
        readCustomerOrder(scope, record.order_id),
        readSettings(SettingGroup.Reviews),
    ]);
    const language = contactLanguage(record);
    const order = await asCustomerRead(scope, record.order_id, dutch, language);
    return {
        email: order.contact.email,
        hasDishes: async () =>
            dishesToReview(order, record.access_key).length > 0,
        language,
        now,
        order,
        record,
        settings,
    };
}

async function readEmails(
    scope: MedusaContainer,
    orderIds: readonly string[],
): Promise<ReadonlyMap<string, string | null>> {
    const { data } = await scope
        .resolve(ContainerRegistrationKeys.QUERY)
        .graph({
            entity: 'order',
            fields: ['id', 'email'],
            filters: { id: [...orderIds] },
        });
    return new Map(
        OrdersWithEmail.parse(data).map(({ email, id }) => [
            id,
            textOrNull(email),
        ]),
    );
}

async function judgeEach(
    scope: MedusaContainer,
    now: Date,
): Promise<{
    readonly faults: unknown[];
    readonly judged: JudgedRequest[];
}> {
    const requests = await scope
        .resolve<ReviewsService>(REVIEWS_MODULE)
        .listReviewRequests(
            {
                due_at: {
                    $gte: subDays(now, DAYS_AFTER_DUE),
                    $lte: now,
                },
                state: Object.values(ReviewRequestState).filter(
                    (state) => state !== ReviewRequestState.Sent,
                ),
            },
            { order: { due_at: 'ASC' } },
        );
    const orderIds = requests.map(({ order_id: orderId }) => orderId);
    const [records, emails, settings] = await Promise.all([
        scope
            .resolve<OrdersService>(ORDERS_MODULE)
            .listOrderRecords({ order_id: orderIds }),
        readEmails(scope, orderIds),
        readSettings(SettingGroup.Reviews),
    ]);
    const byOrder = new Map(
        records.map((record) => [record.order_id, record] as const),
    );
    const { faults, results } = await settleTogether(
        requests,
        async ({ order_id: orderId, state }): Promise<JudgedRequest[]> => {
            const record = byOrder.get(orderId);
            if (!record) {
                return [];
            }
            const email = emails.get(orderId);
            if (email === undefined) {
                throw new Error(`Order ${orderId} cannot be read`);
            }
            const skip =
                state === ReviewRequestState.Planned
                    ? await judgeOrder(scope, {
                          email,
                          hasDishes: async () =>
                              dishesToReview(
                                  await readCustomerOrder(scope, orderId),
                                  record.access_key,
                              ).length > 0,
                          now,
                          record,
                          settings,
                      })
                    : (SKIP_OF_STATE[state] ?? null);
            return [{ emailKey: record.email_key, orderId, skip, state }];
        },
    );
    return { faults, judged: results.flat() };
}

export async function judgeReviewRequests(
    scope: MedusaContainer,
    now: Date,
): Promise<JudgedRequest[]> {
    const { faults, judged } = await judgeEach(scope, now);
    if (faults.length > 0) {
        captureError(
            new AggregateError(faults, 'Not every request was judged'),
        );
    }
    return judged;
}

async function findRequest(scope: MedusaContainer, orderId: string) {
    const [request] = await scope
        .resolve<ReviewsService>(REVIEWS_MODULE)
        .listReviewRequests({ order_id: orderId }, { take: 1 });
    return request ?? null;
}

function messageKey(orderId: string, sentBefore: Date | null): string {
    const key = `order:${orderId}:${MessageKind.ReviewRequest}`;
    return sentBefore === null ? key : `${key}:${sentBefore.getTime()}`;
}

const prepareRequest = createStep(
    'prepare-review-request',
    async (
        { now, orderId }: RequestToSettle,
        { container },
    ): Promise<StepResponse<PreparedRequest>> => {
        const request = await findRequest(container, orderId);
        if (request?.state !== ReviewRequestState.Planned) {
            return new StepResponse({ message: null, state: null });
        }
        const record = await readOrderRecord(container, orderId);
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
                key: messageKey(orderId, request.sent_at),
                kind: MessageKind.ReviewRequest,
                language: facts.language,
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

function stateAfter(answer: QueueAnswer | null): ReviewRequestState | null {
    switch (answer) {
        case null:
        case MESSAGE_OFF:
        case NO_MAIL_ROOM: {
            return null;
        }
        case MessageResult.NoAddress: {
            return ReviewRequestState.NoAddress;
        }
        default: {
            return ReviewRequestState.Sent;
        }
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
        const request = await findRequest(container, orderId);
        if (request === null) {
            throw new Error(`Order ${orderId} has no review request`);
        }
        await reviews.updateReviewRequests({
            id: request.id,
            sent_at:
                state === ReviewRequestState.Sent
                    ? new Date(now)
                    : request.sent_at,
            state,
        });
        return new StepResponse(state, {
            id: request.id,
            sentAt: request.sent_at,
        });
    },
    async (before, { container }) => {
        if (before) {
            await container
                .resolve<ReviewsService>(REVIEWS_MODULE)
                .updateReviewRequests({
                    id: before.id,
                    sent_at: before.sentAt,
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
                state: given.prepared.state ?? stateAfter(given.answer ?? null),
            })),
        );
        return new WorkflowResponse(state);
    },
);

async function settle(
    scope: MedusaContainer,
    { emailKey, orderId }: Pick<JudgedRequest, 'emailKey' | 'orderId'>,
    now: Date,
): Promise<ReviewRequestState> {
    const run = async () => {
        const { result } = await settleRequest(scope).run({
            input: { now: now.toISOString(), orderId },
        });
        return result ?? ReviewRequestState.Planned;
    };
    return emailKey === null
        ? run()
        : underSmallLock(scope, SmallLock.address(emailKey), run);
}

export async function judgeReviewRequest(
    scope: MedusaContainer,
    orderId: string,
    now: Date = new Date(),
): Promise<JudgedRequest> {
    const [record, request] = await Promise.all([
        readOrderRecord(scope, orderId),
        findRequest(scope, orderId),
    ]);
    return {
        emailKey: record.email_key,
        orderId,
        skip: await judgeOrder(scope, await readFacts(scope, record, now)),
        state: request?.state ?? ReviewRequestState.Planned,
    };
}

async function planAgain(
    scope: MedusaContainer,
    orderId: string,
): Promise<void> {
    await planReviewRequest(scope).run({ input: { orderId } });
    const request = await findRequest(scope, orderId);
    if (request !== null && request.state !== ReviewRequestState.Planned) {
        await scope
            .resolve<ReviewsService>(REVIEWS_MODULE)
            .updateReviewRequests({
                id: request.id,
                state: ReviewRequestState.Planned,
            });
    }
}

export async function sendReviewRequest(
    scope: MedusaContainer,
    orderId: string,
    now: Date = new Date(),
): Promise<JudgedRequest> {
    const judged = await judgeReviewRequest(scope, orderId, now);
    if (judged.skip === null) {
        await planAgain(scope, orderId);
    } else if (
        judged.state !== ReviewRequestState.Planned ||
        finalStateOf(judged.skip) === null
    ) {
        return judged;
    }
    return { ...judged, state: await settle(scope, judged, now) };
}

export async function sendReviewRequests(
    scope: MedusaContainer,
    now: Date = new Date(),
): Promise<Readonly<Record<string, number>>> {
    const { faults: notJudged, judged } = await judgeEach(scope, now);
    const planned = judged.filter(
        ({ skip, state }) =>
            state === ReviewRequestState.Planned &&
            (skip === null || finalStateOf(skip) !== null),
    );
    const states: Record<string, number> = {};
    const { faults: notSettled } = await settleTogether(
        planned,
        async (request) => {
            const state = await settle(scope, request, now);
            states[state] = (states[state] ?? 0) + 1;
        },
    );
    const faults = [...notJudged, ...notSettled];
    if (faults.length > 0) {
        throw new AggregateError(faults, 'Not every request was handled');
    }
    return states;
}
