import type { MedusaContainer } from '@medusajs/framework/types';
import { ProblemCode } from '@minomarkt/shared/problems';
import type { RefundByHandInput } from '@minomarkt/shared/shapes/refund';
import { ActorKind, Channel, Role } from '@minomarkt/shared/values/people';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { readProblem } from '~/lib/problem';
import {
    isPossibleDay,
    refundByHand,
} from '~/workflows/refunds/refund-by-hand';

const { writeRefused } = vi.hoisted(() => ({
    writeRefused: vi.fn<(...given: unknown[]) => Promise<void>>(),
}));

vi.mock('~/workflows/orders/whole-order', () => ({
    withMoneyFirst: (_orderId: string, steps: () => unknown) => steps(),
    withWholeOrder: (_orderId: string, steps: () => unknown) => steps(),
}));
vi.mock('~/modules/staff/access/log', () => ({
    writeLog: vi.fn(),
    writeRefused,
}));
vi.mock('~/workflows/messages/raise-alert', () => ({
    raiseAlert: vi.fn(),
    raiseAlertAlone: vi.fn(),
}));
vi.mock('~/workflows/messages/queue-message', () => ({
    MESSAGE_OFF: 'off',
    queueMessage: vi.fn(() => ({ config: vi.fn() })),
}));
vi.mock('~/workflows/staff-orders/read/read-order', () => ({
    readOrder: vi.fn(),
}));

const INPUT: RefundByHandInput = {
    actor: {
        kind: ActorKind.Staff,
        staffId: 'staff_invented',
        name: 'Invented Person',
        role: Role.Staff,
    },
    channel: Channel.Dashboard,
    key: 'key-invented-1',
    orderId: 'order_invented',
    amountCents: 550,
    day: '2027-01-09',
    reason: 'Verzonnen',
    triesAgain: null,
};

const NO_SCOPE = {} as MedusaContainer;

beforeEach(() => {
    writeRefused.mockReset().mockResolvedValue();
});

describe('refundByHand', () => {
    it('is only for the owner, and logs a refusal', async () => {
        const error: unknown = await refundByHand(NO_SCOPE, INPUT).catch(
            (error: unknown) => error,
        );
        expect(readProblem(error)?.code).toBe(ProblemCode.NotAllowed);
        expect(writeRefused).toHaveBeenCalledWith(
            NO_SCOPE,
            INPUT.actor,
            expect.objectContaining({
                details: { problem: ProblemCode.NotAllowed },
                subject: 'order_invented',
            }),
        );
    });
});

describe('isPossibleDay', () => {
    it.each([
        ['2027-01-08', false],
        ['2027-01-09', true],
        ['2027-01-12', true],
        ['2027-01-13', false],
    ])('takes %s: %s', (day, possible) => {
        expect(isPossibleDay(day, '2027-01-09', '2027-01-12')).toBe(possible);
    });
});
