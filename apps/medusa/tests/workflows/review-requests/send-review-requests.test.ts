import { asValue } from '@medusajs/framework/awilix';
import type { MedusaContainer } from '@medusajs/framework/types';
import {
    ContainerRegistrationKeys,
    createMedusaContainer,
    Modules,
} from '@medusajs/framework/utils';
import { MessageKind } from '@minomarkt/shared/values/message-kinds';
import { OrderState } from '@minomarkt/shared/values/order';
import {
    RefusalKind,
    ReviewRequestState,
} from '@minomarkt/shared/values/people';
import { subDays, subHours } from 'date-fns';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { ORDERS_MODULE } from '~/modules/orders/index';
import { PEOPLE_MODULE } from '~/modules/people/index';
import { REVIEWS_MODULE } from '~/modules/reviews/index';
import {
    judgeReviewRequests,
    ReviewSkip,
    sendReviewRequest,
    sendReviewRequests,
} from '~/workflows/review-requests/send-review-requests';

const calls = vi.hoisted(() => ({
    order: vi.fn<(container: unknown, orderId: string) => unknown>(),
    plan: vi.fn(),
    queue: vi.fn(),
    settings: vi.fn(),
    usable: vi.fn(),
}));

vi.mock('~/workflows/orders/read/customer-order', () => ({
    readCustomerOrder: calls.order,
}));
vi.mock('~/workflows/orders/read/as-customer-read', () => ({
    asCustomerRead: async (_: unknown, __: string, order: object) => order,
}));
vi.mock('~/modules/system/settings/read', () => ({
    readSettings: calls.settings,
}));
vi.mock('~/workflows/messages/person-message', () => ({
    readUsable: calls.usable,
    SubjectType: { Customer: 'customer', Order: 'order' },
}));
vi.mock('~/workflows/review-requests/plan-review-request', () => ({
    planReviewRequest: () => ({ run: calls.plan }),
}));
vi.mock('~/workflows/messages/queue-message', async () => {
    const sdk = await import('@medusajs/framework/workflows-sdk');
    return {
        MESSAGE_OFF: 'off',
        NO_MAIL_ROOM: 'no_mail_room',
        queueMessage: sdk.createStep(
            'queue-message',
            async (input: unknown) =>
                new sdk.StepResponse(await calls.queue(input)),
        ),
    };
});

const NOW = new Date('2027-01-11T10:00:00.000Z');
const ORDER_ID = 'order_invented';
const EMAIL_KEY = 'email-key';

const DISH = {
    address: 'pizza-voorbeeld',
    dishId: 'prod_pizza',
    name: 'Pizza Voorbeeld',
    photo: null,
};

interface Request {
    id: string;
    due_at: Date;
    order_id: string;
    sent_at: Date | null;
    state: ReviewRequestState;
}

let records: Record<string, unknown>[];
let refusals: Record<string, unknown>[];
let requests: Request[];
let scope: MedusaContainer;

function record(changes: object = {}) {
    return {
        access_key: 'a/b+c',
        email_key: EMAIL_KEY,
        handed_over_together: false,
        order_id: ORDER_ID,
        phone_key: 'phone-key',
        picked_up_at: subDays(NOW, 1),
        state: OrderState.PickedUp,
        ...changes,
    };
}

function request(changes: Partial<Request> = {}): Request {
    return {
        due_at: subHours(NOW, 12),
        id: 'revreq_1',
        order_id: ORDER_ID,
        sent_at: null,
        state: ReviewRequestState.Planned,
        ...changes,
    };
}

function know(lines: readonly object[] = [DISH]) {
    calls.order.mockResolvedValue({
        againAddress: '/opnieuw/',
        contact: { email: 'noor@example.test', firstName: 'Noor' },
        lines,
        number: '1042',
    });
}

function has(wanted: unknown, value: unknown): boolean {
    return Array.isArray(wanted) ? wanted.includes(value) : wanted === value;
}

beforeEach(() => {
    vi.resetAllMocks();
    records = [record()];
    refusals = [];
    requests = [request()];
    know();
    calls.queue.mockResolvedValue({ id: 'msg_1' });
    calls.settings.mockResolvedValue({
        delayHours: 12,
        googleUrl: '',
        pauseDays: 30,
    });
    calls.usable.mockResolvedValue({ email: 'noor@example.test', phone: null });
    scope = createMedusaContainer();
    scope.register(
        ContainerRegistrationKeys.QUERY,
        asValue({
            graph: async () => ({
                data: records.map(({ order_id: id }) => ({
                    email: 'noor@example.test',
                    id,
                })),
            }),
        }),
    );
    scope.register(
        ORDERS_MODULE,
        asValue({
            listOrderRecords: async (filters: Record<string, unknown>) =>
                records.filter((row) =>
                    Object.entries(filters).every(([name, wanted]) =>
                        has(wanted, row[name]),
                    ),
                ),
        }),
    );
    scope.register(
        PEOPLE_MODULE,
        asValue({
            listMessageRefusals: async (wanted: Record<string, unknown>) =>
                refusals.filter((row) =>
                    Object.entries(wanted).every(
                        ([name, value]) => row[name] === value,
                    ),
                ),
        }),
    );
    scope.register(
        REVIEWS_MODULE,
        asValue({
            listReviewRequests: async ({
                due_at: due,
                order_id: orderId,
                sent_at: sent,
                state,
            }: {
                due_at?: { $gte: Date; $lte: Date };
                order_id?: string | string[];
                sent_at?: { $gte: Date };
                state?: string[];
            }) =>
                requests.filter(
                    (row) =>
                        (orderId === undefined || has(orderId, row.order_id)) &&
                        (state === undefined || has(state, row.state)) &&
                        (due === undefined ||
                            (row.due_at >= due.$gte &&
                                row.due_at <= due.$lte)) &&
                        (sent === undefined ||
                            (row.sent_at !== null && row.sent_at >= sent.$gte)),
                ),
            updateReviewRequests: async (
                changes: Partial<Request> & { id: string },
            ) => {
                requests = requests.map((row) =>
                    row.id === changes.id ? { ...row, ...changes } : row,
                );
            },
        }),
    );
    scope.register(
        Modules.LOCKING,
        asValue({
            execute: async (_key: string, work: () => Promise<unknown>) =>
                work(),
        }),
    );
});

describe('asking for a review', () => {
    it('queues one mail with the links of the order', async () => {
        await sendReviewRequests(scope, NOW);
        expect(calls.queue).toHaveBeenCalledExactlyOnceWith({
            key: `order:${ORDER_ID}:review_request`,
            language: 'nl',
            kind: MessageKind.ReviewRequest,
            subject: { id: ORDER_ID, type: 'order' },
            values: expect.objectContaining({
                dishes: [
                    {
                        address:
                            '/gerecht/pizza-voorbeeld/?utm_source=review_request&utm_medium=email&code=a%2Fb%2Bc#reviews',
                        name: 'Pizza Voorbeeld',
                        photo: null,
                    },
                ],
                googleUrl: null,
                stopAddress: '/afmelden/?code=a%2Fb%2Bc',
                stopAtOnceAddress: '/api/afmelden?code=a%2Fb%2Bc',
            }) as unknown,
        });
        expect(requests[0]).toMatchObject({
            sent_at: NOW,
            state: ReviewRequestState.Sent,
        });
    });

    it('asks nothing a second time', async () => {
        await sendReviewRequests(scope, NOW);
        await sendReviewRequests(scope, NOW);
        expect(calls.queue).toHaveBeenCalledOnce();
    });

    it('names a dish once and at most five', async () => {
        know([
            DISH,
            DISH,
            ...Array.from({ length: 6 }, (_, index) => ({
                ...DISH,
                dishId: `prod_${index}`,
            })),
        ]);
        await sendReviewRequests(scope, NOW);
        const [[{ values }]] = calls.queue.mock.calls as [
            [{ values: { dishes: unknown[] } }],
        ];
        expect(values.dishes).toHaveLength(5);
    });

    it('waits for the moment and stops a week after it', async () => {
        requests = [request({ due_at: new Date(NOW.getTime() + 1) })];
        expect(await judgeReviewRequests(scope, NOW)).toEqual([]);
        requests = [request({ due_at: subDays(NOW, 8) })];
        expect(await judgeReviewRequests(scope, NOW)).toEqual([]);
    });

    it('asks after the longest delay that can be set', async () => {
        records = [record({ picked_up_at: subHours(NOW, 7 * 24 + 15) })];
        requests = [request({ due_at: subHours(NOW, 16) })];
        await sendReviewRequests(scope, NOW);
        expect(calls.queue).toHaveBeenCalledOnce();
    });
});

describe('an order that cannot be read', () => {
    beforeEach(() => {
        records = [record({ order_id: 'order_broken' }), record()];
        requests = [
            request({ id: 'revreq_broken', order_id: 'order_broken' }),
            request(),
        ];
        const read = calls.order.getMockImplementation();
        calls.order.mockImplementation(
            async (container: unknown, orderId: string) => {
                if (orderId === 'order_broken') {
                    throw new Error('invented fault');
                }
                return read?.(container, orderId);
            },
        );
    });

    it('keeps nobody else from being asked', async () => {
        await expect(sendReviewRequests(scope, NOW)).rejects.toThrow(
            AggregateError,
        );
        expect(calls.queue).toHaveBeenCalledOnce();
        expect(requests.map(({ state }) => state)).toEqual([
            ReviewRequestState.Planned,
            ReviewRequestState.Sent,
        ]);
    });

    it('is left out of the figures when it is gone', async () => {
        scope.register(
            ContainerRegistrationKeys.QUERY,
            asValue({
                graph: async () => ({
                    data: [{ email: 'noor@example.test', id: ORDER_ID }],
                }),
            }),
        );
        const judged = await judgeReviewRequests(scope, NOW);
        expect(judged.map(({ orderId }) => orderId)).toEqual([ORDER_ID]);
    });

    it('is left out of the figures', async () => {
        const judged = await judgeReviewRequests(scope, NOW);
        expect(judged.map(({ orderId }) => orderId)).toEqual([ORDER_ID]);
    });
});

describe('a customer who is not asked', () => {
    const refusal = {
        email_key: EMAIL_KEY,
        kind: RefusalKind.Review,
        phone_key: null,
    };

    it.each([
        [
            ReviewSkip.NoAddress,
            ReviewRequestState.NoAddress,
            () => calls.usable.mockResolvedValue({ email: null, phone: null }),
        ],
        [
            ReviewSkip.HandedOverTogether,
            ReviewRequestState.HandedOverTogether,
            () => {
                records = [record({ handed_over_together: true })];
            },
        ],
        [
            ReviewSkip.Stopped,
            ReviewRequestState.Stopped,
            () => {
                refusals = [refusal];
            },
        ],
        [
            ReviewSkip.NotPickedUp,
            ReviewRequestState.Planned,
            () => {
                records = [record({ state: OrderState.NotPickedUp })];
            },
        ],
        [
            ReviewSkip.NothingToAsk,
            ReviewRequestState.Planned,
            () => know([{ ...DISH, address: null }]),
        ],
        [
            ReviewSkip.AskedRecently,
            ReviewRequestState.Planned,
            () => {
                records = [record(), record({ order_id: 'order_earlier' })];
                requests = [
                    request(),
                    request({
                        id: 'revreq_earlier',
                        order_id: 'order_earlier',
                        sent_at: subDays(NOW, 29),
                        state: ReviewRequestState.Sent,
                    }),
                ];
            },
        ],
    ])('is noted as %s, then %s', async (skip, state, change) => {
        change();
        const [judged] = await judgeReviewRequests(scope, NOW);
        expect(judged?.skip).toBe(skip);
        await sendReviewRequests(scope, NOW);
        expect(calls.queue).not.toHaveBeenCalled();
        expect(requests[0]).toMatchObject({ sent_at: null, state });
    });

    it('is asked again after the pause', async () => {
        records = [record(), record({ order_id: 'order_earlier' })];
        requests = [
            request(),
            request({
                id: 'revreq_earlier',
                order_id: 'order_earlier',
                sent_at: subDays(NOW, 31),
                state: ReviewRequestState.Sent,
            }),
        ];
        await sendReviewRequests(scope, NOW);
        expect(calls.queue).toHaveBeenCalledOnce();
    });

    it.each([
        ['the message is off', 'off'],
        ['the month has no room', 'no_mail_room'],
    ])('stays planned while %s', async (_name, answer) => {
        calls.queue.mockResolvedValue(answer);
        await sendReviewRequests(scope, NOW);
        expect(requests[0]?.state).toBe(ReviewRequestState.Planned);
    });

    it('is judged without the whole order when Google has a page', async () => {
        calls.settings.mockResolvedValue({
            delayHours: 12,
            googleUrl: 'https://reviews.example.test/',
            pauseDays: 30,
        });
        const [judged] = await judgeReviewRequests(scope, NOW);
        expect(judged?.skip).toBeNull();
        expect(calls.order).not.toHaveBeenCalled();
    });

    it('is asked with only the page of Google', async () => {
        know([]);
        calls.settings.mockResolvedValue({
            delayHours: 12,
            googleUrl: 'https://reviews.example.test/',
            pauseDays: 30,
        });
        await sendReviewRequests(scope, NOW);
        expect(calls.queue).toHaveBeenCalledOnce();
    });
});

describe('asking for the review of one order', () => {
    it('plans an order that had no request', async () => {
        requests = [];
        calls.plan.mockImplementation(async () => {
            requests = [request({ due_at: subDays(NOW, 20) })];
        });
        expect(await sendReviewRequest(scope, ORDER_ID, NOW)).toMatchObject({
            skip: null,
            state: ReviewRequestState.Sent,
        });
        expect(calls.queue).toHaveBeenCalledOnce();
    });

    it('asks again after an earlier refusal that is gone', async () => {
        requests = [request({ state: ReviewRequestState.NoConsent })];
        await sendReviewRequest(scope, ORDER_ID, NOW);
        expect(requests[0]?.state).toBe(ReviewRequestState.Sent);
    });

    it('never asks twice within the pause', async () => {
        requests = [
            request({
                sent_at: subDays(NOW, 2),
                state: ReviewRequestState.Sent,
            }),
        ];
        expect(await sendReviewRequest(scope, ORDER_ID, NOW)).toMatchObject({
            skip: ReviewSkip.AskedRecently,
        });
        expect(calls.queue).not.toHaveBeenCalled();
    });

    it('sends a new mail after the pause', async () => {
        const sentAt = subDays(NOW, 31);
        requests = [
            request({ sent_at: sentAt, state: ReviewRequestState.Sent }),
        ];
        await sendReviewRequest(scope, ORDER_ID, NOW);
        expect(calls.queue).toHaveBeenCalledExactlyOnceWith(
            expect.objectContaining({
                key: `order:${ORDER_ID}:review_request:${sentAt.getTime()}`,
            }),
        );
        expect(requests[0]).toMatchObject({
            sent_at: NOW,
            state: ReviewRequestState.Sent,
        });
    });
});
