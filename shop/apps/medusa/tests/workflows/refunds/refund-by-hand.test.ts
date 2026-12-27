import { ProblemCode } from '@minomarkt/shared/problems';
import type { RefundByHandInput } from '@minomarkt/shared/shapes/refund';
import { ActorKind, Channel, Role } from '@minomarkt/shared/values/people';
import type { MedusaContainer } from '@medusajs/framework/types';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { readProblem } from '../../../src/lib/problem.ts';
import {
    isPossibleDay,
    refundByHand,
} from '../../../src/workflows/refunds/refund-by-hand.ts';

const { writeRefused } = vi.hoisted(() => ({
    writeRefused: vi.fn<(...given: unknown[]) => Promise<void>>(),
}));

vi.mock('../../../src/workflows/orders/whole-order.ts', () => ({
    withWholeOrder: (_orderId: string, steps: () => unknown) => steps(),
}));
vi.mock('../../../src/modules/staff/access/log.ts', () => ({
    writeLog: vi.fn(),
    writeRefused,
}));
vi.mock('../../../src/workflows/messages/raise-alert.ts', () => ({
    raiseAlert: vi.fn(),
    raiseAlertAlone: vi.fn(),
}));
vi.mock('../../../src/workflows/messages/queue-message.ts', () => ({
    MESSAGE_OFF: 'off',
    queueMessage: vi.fn(() => ({ config: vi.fn() })),
}));
vi.mock('../../../src/workflows/staff-orders/read/read-order.ts', () => ({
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
            (thrown: unknown) => thrown,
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
