import { EventEmitter } from 'node:events';

import type {
    AuthenticatedMedusaRequest,
    MedusaResponse,
} from '@medusajs/framework/http';
import { Modules } from '@medusajs/framework/utils';
import { Role } from '@minomarkt/shared/values/people';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { GET } from '../../../../../src/api/admin/shop/live/route.ts';
import { live } from '../../../../../src/api/rules/live.ts';

type Notice = Readonly<Record<string, unknown>>;

interface Subscription {
    readonly subscriber: (notice: Notice) => void;
    readonly subscriberId: string;
    readonly workflowId: string;
}

const { requireStaff } = vi.hoisted(() => ({ requireStaff: vi.fn() }));

vi.mock('../../../../../src/modules/staff/access/require-staff.ts', () => ({
    requireStaff,
}));

class PretendResponse extends EventEmitter {
    destroyed = false;
    readonly text: string[] = [];
    readonly writeHead = vi.fn();
    readonly write = (text: string) => this.text.push(text);
    readonly end = vi.fn(() => this.emit('close'));
}

const subscriptions = new Map<string, Subscription>();
const engine = {
    subscribe: vi.fn(async (given: Subscription) => {
        subscriptions.set(given.subscriberId, given);
    }),
    unsubscribe: vi.fn(
        async ({ subscriberOrId }: { subscriberOrId: string }) => {
            subscriptions.delete(subscriberOrId);
        },
    ),
};
const logger = { error: vi.fn(), info: vi.fn() };
const request = {
    auth_context: { actor_id: 'user_1' },
    scope: {
        resolve: (name: string) =>
            name === Modules.WORKFLOW_ENGINE ? engine : logger,
    },
} as unknown as AuthenticatedMedusaRequest;

async function open(response = new PretendResponse()) {
    await GET(request, response as unknown as MedusaResponse);
    return response;
}

function tell(notice: Notice): void {
    for (const { subscriber } of subscriptions.values()) {
        subscriber(notice);
    }
}

const change = { ids: ['order_1'], kind: 'order' };

beforeEach(() => {
    vi.clearAllMocks();
    vi.useFakeTimers();
    subscriptions.clear();
    requireStaff.mockReset().mockResolvedValue({ id: 'staff_1' });
});

afterEach(() => {
    vi.useRealTimers();
});

describe('the live connection', () => {
    it('is for staff', () => {
        expect(live.rules).toEqual([
            { address: '/admin/shop/live', method: 'GET', role: Role.Staff },
        ]);
    });

    it('gives every open dashboard the kind and the ids', async () => {
        const pages = [await open(), await open()];
        tell({ eventType: 'onFinish', result: change });
        for (const { text } of pages) {
            expect(text.at(-1)).toBe(`data: ${JSON.stringify(change)}\n\n`);
        }
    });

    it.each([
        ['another notice', { eventType: 'onBegin' }],
        [
            'more than ids',
            {
                eventType: 'onFinish',
                result: { ...change, email: 'anna@example.test' },
            },
        ],
    ])('passes over %s', async (_name, notice) => {
        const { text } = await open();
        tell(notice);
        expect(text).toEqual([': alive\n\n']);
    });

    it('opens nothing without a session', async () => {
        requireStaff.mockRejectedValue(new Error('Unauthorized'));
        await expect(open()).rejects.toThrow('Unauthorized');
        expect(engine.subscribe).not.toHaveBeenCalled();
    });

    it('checks the person every 25 seconds', async () => {
        const response = await open();
        await vi.advanceTimersByTimeAsync(25_000);
        expect(requireStaff).toHaveBeenCalledTimes(2);
        expect(response.text).toHaveLength(2);
    });

    it('ends for a person who was removed', async () => {
        const response = await open();
        requireStaff.mockRejectedValue(new Error('Unauthorized'));
        await vi.advanceTimersByTimeAsync(25_000);
        expect(response.end).toHaveBeenCalledOnce();
        expect(subscriptions.size).toBe(0);
    });

    it('cleans up when the page closes', async () => {
        const response = await open();
        response.emit('close');
        expect(subscriptions.size).toBe(0);
        await vi.advanceTimersByTimeAsync(60_000);
        expect(requireStaff).toHaveBeenCalledOnce();
    });

    it('cleans up when the page closed while it opened', async () => {
        const response = new PretendResponse();
        response.destroyed = true;
        await open(response);
        expect(subscriptions.size).toBe(0);
        expect(response.writeHead).not.toHaveBeenCalled();
    });
});
