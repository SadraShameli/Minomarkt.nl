import { ProblemCode } from '@minomarkt/shared/problems';
import { OrderState, RefundState } from '@minomarkt/shared/values/order';
import { describe, expect, it, vi } from 'vitest';

import { readProblem } from '../../../src/lib/problem.ts';
import {
    AgainWay,
    requireStockAnswers,
    wayToTryAgain,
} from '../../../src/workflows/staff-orders/confirm-refund.ts';

vi.mock('../../../src/workflows/orders/whole-order.ts', () => ({
    withWholeOrder: (_orderId: string, steps: () => unknown) => steps(),
}));
vi.mock('../../../src/workflows/messages/raise-alert.ts', () => ({
    raiseAlert: vi.fn(),
    raiseAlertAlone: vi.fn(),
}));
vi.mock('../../../src/workflows/messages/queue-message.ts', () => ({
    MESSAGE_OFF: 'off',
    queueMessage: vi.fn(() => ({ config: vi.fn() })),
}));

const failed = { id: 'refrec_one', state: RefundState.Failed };
const retry = (state: RefundState) => [{ retry_of: failed.id, state }];

describe('wayToTryAgain', () => {
    it('finishes a refund without an answer with its own key', () => {
        const refund = { id: 'refrec_one', state: RefundState.Requested };
        expect(
            wayToTryAgain(refund, [], OrderState.CancelRequested, false),
        ).toBe(AgainWay.Finish);
    });

    it('makes a new refund after a refusal, once', () => {
        const state = OrderState.PickedUp;
        expect(wayToTryAgain(failed, [], state, false)).toBe(AgainWay.New);
        expect(
            wayToTryAgain(failed, retry(RefundState.Failed), state, false),
        ).toBe(AgainWay.New);
        expect(
            wayToTryAgain(failed, retry(RefundState.AtMollie), state, false),
        ).toBeNull();
    });

    it('leaves a running cancel to the button of the cancel', () => {
        expect(
            wayToTryAgain(failed, [], OrderState.CancelRequested, false),
        ).toBeNull();
    });

    it('sends a double payment back outside the sums of the order', () => {
        expect(wayToTryAgain(failed, [], OrderState.Received, true)).toBe(
            AgainWay.SendBack,
        );
    });

    it('never repeats a refund that is done', () => {
        const done = { id: 'refrec_one', state: RefundState.Done };
        expect(wayToTryAgain(done, [], OrderState.Received, false)).toBeNull();
    });
});

describe('requireStockAnswers', () => {
    const stockQuestions = [
        { choiceId: null, lineId: 'soup', name: 'Soep', pieces: 1 },
    ];

    it('asks an answer for every question', () => {
        const answer = { backInStock: false, choiceId: null, lineId: 'soup' };
        expect(() =>
            requireStockAnswers({ stockQuestions }, [answer]),
        ).not.toThrow();
        let error: unknown;
        try {
            requireStockAnswers({ stockQuestions }, []);
        } catch (thrown) {
            error = thrown;
        }
        expect(readProblem(error)?.code).toBe(ProblemCode.DetailsMissing);
    });
});
