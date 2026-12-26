import type { MedusaContainer } from '@medusajs/framework/types';
import { ActionCode } from '@minomarkt/emails/chat/buttons';
import { ProblemCode } from '@minomarkt/shared/problems';
import { OrderState } from '@minomarkt/shared/values/order';
import { Role } from '@minomarkt/shared/values/people';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { readProblem, throwProblem } from '../../../src/lib/problem.ts';
import type { ShopContext } from '../../../src/telegram/context.ts';
import { answerShort, isOnScreen } from '../../../src/telegram/deliver.ts';
import { showOrder } from '../../../src/telegram/screens/order.ts';
import part from '../../../src/telegram/screens/order-actions.ts';
import { handOver } from '../../../src/workflows/orders/hand-over.ts';
import { notPickedUp } from '../../../src/workflows/orders/not-picked-up.ts';
import { takeStep } from '../../../src/workflows/staff-orders/staff-steps.ts';

const { delay, sync } = vi.hoisted(() => ({ delay: vi.fn(), sync: vi.fn() }));

vi.mock('@sentry/bun', () => ({ captureException: vi.fn() }));
vi.mock('../../../src/telegram/deliver.ts', () => ({
    answerShort: vi.fn(),
    isOnScreen: vi.fn(),
}));
vi.mock('../../../src/telegram/screens/order.ts', () => ({
    showOrder: vi.fn(),
}));
vi.mock('../../../src/workflows/orders/delay-order.ts', () => ({
    delayOrder: () => ({ run: delay }),
}));
vi.mock('../../../src/workflows/orders/hand-over.ts', () => ({
    handOver: vi.fn(),
}));
vi.mock('../../../src/workflows/orders/not-picked-up.ts', () => ({
    notPickedUp: vi.fn(),
}));
vi.mock('../../../src/workflows/staff-orders/staff-steps.ts', () => ({
    takeStep: vi.fn(),
}));
vi.mock('../../../src/workflows/staff-orders/read/find-record.ts', () => ({
    findRecord: async () => ({ order_id: 'order_1' }),
}));
vi.mock('../../../src/workflows/telegram/sync-card.ts', () => ({
    syncCard: () => ({ run: sync }),
}));

const scope = {} as MedusaContainer;
const context = {
    shop: {
        bot: 'kitchen',
        person: { id: 'staff_1', name: 'Sam', role: Role.Staff },
        scope,
    },
    update: { update_id: 7 },
} as ShopContext;
const asked = {
    actor: { kind: 'staff', name: 'Sam', role: Role.Staff, staffId: 'staff_1' },
    channel: 'telegram',
    key: 'telegram:kitchen:7',
    orderId: 'order_1',
};

async function press(code: ActionCode, subject: string) {
    const handler = part.actions?.find((action) => action.code === code);
    return handler?.start(context, { page: 1, subject });
}

const step = (subject: string) => press(ActionCode.OrderStep, subject);
const said = () => vi.mocked(answerShort).mock.calls[0]?.[1];

beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(isOnScreen).mockResolvedValue(false);
});

describe('a step', () => {
    it('starts the same workflow as the dashboard', async () => {
        await step('1042.received.preparing');
        expect(takeStep).toHaveBeenCalledExactlyOnceWith(scope, 'preparing', {
            ...asked,
            seenState: 'received',
        });
        expect(said()).toBe(
            'Bestelling #1042 staat nu op ‘In voorbereiding’.',
        );
    });

    it('hands over, also after "not picked up"', async () => {
        await step('1042.not_picked_up.picked_up');
        expect(handOver).toHaveBeenCalledWith(scope, {
            ...asked,
            seenState: 'not_picked_up',
        });
        await step('1042.ready.not_picked_up');
        expect(notPickedUp).toHaveBeenCalledOnce();
    });

    it('that a colleague already did names them and the state', async () => {
        vi.mocked(takeStep).mockImplementation(async () =>
            throwProblem(ProblemCode.AlreadyDone, {
                at: null,
                person: 'Eva',
                state: OrderState.Ready,
            }),
        );
        await step('1042.preparing.ready');
        expect(said()).toContain('Klaar voor afhalen, door Eva');
        expect(sync).toHaveBeenCalledExactlyOnceWith({
            input: { orderId: 'order_1' },
        });
    });

    it('changes the screen of one person, never a posted card', async () => {
        expect(await step('1042.received.preparing')).toBeNull();
        expect(showOrder).not.toHaveBeenCalled();
        vi.mocked(isOnScreen).mockResolvedValue(true);
        await step('1042.received.preparing');
        expect(showOrder).toHaveBeenCalledWith(context, '1042', null);
    });

    it.each(['1042', '1042.received.cancelled', 'x.received.preparing'])(
        'that was made up is refused: %s',
        async (subject) => {
            const error = await (async () => step(subject))().catch(
                (reason: unknown) => reason,
            );
            expect(readProblem(error)?.code).toBe('not_found');
            expect(takeStep).not.toHaveBeenCalled();
        },
    );
});

describe('a delay', () => {
    it('holds the time that the person saw', async () => {
        delay.mockResolvedValue({
            result: { isTold: true, newStart: '2027-01-09T17:15:00.000Z' },
        });
        await press(ActionCode.OrderDelay, '1042.1799514000');
        expect(delay).toHaveBeenCalledExactlyOnceWith({
            input: {
                ...asked,
                seenStart: new Date(1_799_514_000_000).toISOString(),
            },
        });
        expect(said()).toContain('verzet naar 18:15');
        expect(said()).not.toContain('Bel de klant');
    });

    it('asks to call when the customer gets no text message', async () => {
        delay.mockResolvedValue({
            result: { isTold: false, newStart: '2027-01-09T17:15:00.000Z' },
        });
        await press(ActionCode.OrderDelay, '1042.1799514000');
        expect(said()).toContain('verzet naar 18:15');
        expect(said()).toContain('Bel de klant');
    });
});
