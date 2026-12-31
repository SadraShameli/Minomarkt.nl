import { asValue } from '@medusajs/framework/awilix';
import type { MedusaContainer } from '@medusajs/framework/types';
import { createMedusaContainer, Modules } from '@medusajs/framework/utils';
import { pretendEventBus } from '@minomarkt/medusa/tests/workflows/pretend-event-bus';
import { ProblemCode } from '@minomarkt/shared/problems';
import { MessageKind } from '@minomarkt/shared/values/message-kinds';
import { OrderState, WayToPay } from '@minomarkt/shared/values/order';
import { ActorKind, Channel, Role } from '@minomarkt/shared/values/people';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { readProblem } from '~/lib/problem';
import { ORDERS_MODULE } from '~/modules/orders/index';
import {
    sendOrderMessage,
    type SendOrderMessageInput,
} from '~/workflows/order-messages/send-order-message';
import { SendOrderMessageBody } from '~/workflows/order-messages/shapes';

const calls = vi.hoisted(() => ({
    facts: vi.fn(),
    log: vi.fn(),
    queue: vi.fn<(message: { key: string }) => unknown>(),
    writeRefused: vi.fn(),
}));

vi.mock('~/workflows/orders/whole-order', () => ({
    withMoneyFirst: (_orderId: string, steps: () => unknown) => steps(),
    withWholeOrder: (_orderId: string, steps: () => unknown) => steps(),
}));
vi.mock('~/workflows/order-messages/order-facts', () => ({
    readOrderFacts: calls.facts,
}));
vi.mock('~/workflows/orders/order-messages', () => ({
    smsValuesOf: () => ({ name: 'Femke', number: '1042' }),
}));
vi.mock('~/modules/staff/access/log', () => ({
    writeRefused: calls.writeRefused,
}));
vi.mock('~/workflows/access/log-action', async () => {
    const sdk = await import('@medusajs/framework/workflows-sdk');
    return {
        logAction: sdk.createStep('log-action', async (entry: unknown) => {
            calls.log(entry);
            return new sdk.StepResponse(undefined);
        }),
    };
});
vi.mock('~/workflows/messages/queue-message', async () => {
    const sdk = await import('@medusajs/framework/workflows-sdk');
    return {
        queueMessage: sdk.createStep(
            'queue-message',
            async (input: { key: string }) =>
                new sdk.StepResponse(await calls.queue(input)),
        ),
    };
});

const PRESS = {
    actor: {
        kind: ActorKind.Staff,
        name: 'Sam',
        role: Role.Staff,
        staffId: 'staff_sam',
    },
    channel: Channel.Dashboard,
    key: 'invented-key-1',
    orderId: 'order_invented',
} as const;

const ORDER = {
    address: '/afrekenen/bestelling-ontvangen/1042/?code=invented',
    late: null,
    number: '1042',
    openCents: 0,
    pickup: null,
    receipts: [],
    receivedAt: '2027-01-09T12:00:00.000Z',
    state: OrderState.Received,
    way: WayToPay.Online,
};

const emit = vi.fn();
let notes: Record<string, unknown>[];
let scope: MedusaContainer;

function know(changes: object = {}, email: string | null = 'a@example.test') {
    calls.facts.mockResolvedValue({
        language: 'fa',
        order: { ...ORDER, ...changes },
        payAddress: '/afrekenen/betalen/1042/?code=invented',
        refund: null,
        smsEnabled: true,
        usable: { email, phone: '+31200000011' },
    });
}

async function problemOf(input: SendOrderMessageInput) {
    const error: unknown = await sendOrderMessage(scope, input).catch(
        (error: unknown) => error,
    );
    return readProblem(error)?.code;
}

beforeEach(() => {
    vi.clearAllMocks();
    notes = [];
    know();
    calls.queue.mockReset().mockResolvedValue({ id: 'msg_1' });
    scope = createMedusaContainer();
    scope.register(
        ORDERS_MODULE,
        asValue({
            createOrderNotes: async (note: Record<string, unknown>) => {
                notes.push(note);
                return note;
            },
            deleteOrderNotes: async (id: string) => {
                notes = notes.filter((note) => note.id !== id);
            },
            listOrderNotes: async ({ id }: { id: string }) =>
                notes.filter((note) => note.id === id),
            listOrderRecords: async () => [{ order_id: PRESS.orderId }],
            listOrderStateChanges: async () => [],
        }),
    );
    scope.register(
        Modules.LOCKING,
        asValue({ acquire: vi.fn(), release: async () => true }),
    );
    scope.register(Modules.EVENT_BUS, asValue(pretendEventBus(emit)));
});

describe('sending a message again', () => {
    it('goes past the switch, with a key per press', async () => {
        const kind = MessageKind.OrderDetails;
        await sendOrderMessage(scope, { ...PRESS, kind });
        await sendOrderMessage(scope, {
            ...PRESS,
            key: 'invented-key-2',
            kind,
        });
        const keys = calls.queue.mock.calls.map(([{ key }]) => key);
        expect(keys).toEqual([
            'order:order_invented:order_details:again:invented-key-1',
            'order:order_invented:order_details:again:invented-key-2',
        ]);
        expect(calls.queue).toHaveBeenCalledWith(
            expect.objectContaining({ byHand: true, kind, language: 'fa' }),
        );
    });

    it('is logged with the message, never with its content', async () => {
        await sendOrderMessage(scope, {
            ...PRESS,
            kind: MessageKind.OrderDetails,
        });
        expect(calls.log).toHaveBeenCalledWith(
            expect.objectContaining({
                details: {
                    kind: MessageKind.OrderDetails,
                    messageId: 'msg_1',
                },
                subject: PRESS.orderId,
            }),
        );
        expect(emit).not.toHaveBeenCalled();
    });

    it('refuses what does not fit the order, and logs that', async () => {
        const input = { ...PRESS, kind: MessageKind.OrderReady };
        expect(await problemOf(input)).toBe(ProblemCode.NotPossibleNow);
        expect(calls.queue).not.toHaveBeenCalled();
        expect(calls.writeRefused).toHaveBeenCalledWith(
            scope,
            PRESS.actor,
            expect.objectContaining({
                details: { problem: ProblemCode.NotPossibleNow },
            }),
        );
    });

    it('sends the SMS of "ready" without an address', async () => {
        know({ state: OrderState.Ready }, null);
        await sendOrderMessage(scope, {
            ...PRESS,
            kind: MessageKind.OrderReady,
        });
        expect(calls.queue).toHaveBeenCalledWith(
            expect.objectContaining({
                kind: MessageKind.OrderReadySms,
                values: { name: 'Femke', number: '1042' },
            }),
        );
    });

    it('refuses a mail without an SMS when there is no address', async () => {
        know({}, null);
        const input = { ...PRESS, kind: MessageKind.OrderDetails };
        expect(await problemOf(input)).toBe(ProblemCode.NotPossibleNow);
    });
});

describe('a note to the customer', () => {
    const input = { ...PRESS, note: 'We maken je pizza zonder ui.' };

    it('is sent and stands on the order for the customer', async () => {
        await sendOrderMessage(scope, input);
        expect(notes).toMatchObject([
            { text: input.note, visible_to_customer: true },
        ]);
        expect(calls.queue).toHaveBeenCalledWith(
            expect.objectContaining({
                key: `order:order_invented:order_note:${String(notes[0]?.id)}`,
                smsValues: { note: input.note, number: '1042' },
            }),
        );
        expect(emit).toHaveBeenCalledOnce();
    });

    it('is saved once for a double click', async () => {
        await sendOrderMessage(scope, input);
        await sendOrderMessage(scope, input);
        expect(notes).toHaveLength(1);
        const [first, second] = calls.queue.mock.calls;
        expect(first?.[0].key).toBe(second?.[0].key);
    });

    it('is not kept when the message cannot be queued', async () => {
        calls.queue.mockResolvedValue('no_address');
        expect(await problemOf(input)).toBe(ProblemCode.NotPossibleNow);
        expect(notes).toEqual([]);
    });
});

describe('the body of a press', () => {
    it.each([
        { key: 'invented-key-1', kind: 'sign_in_link' },
        { key: 'invented:key:1', kind: 'order_details' },
        { key: 'invented-key-1', note: ' '.repeat(3) },
        { key: 'invented-key-1', kind: 'order_details', note: 'Hallo' },
    ])('refuses %o', (body) => {
        expect(SendOrderMessageBody.safeParse(body).success).toBe(false);
    });
});
