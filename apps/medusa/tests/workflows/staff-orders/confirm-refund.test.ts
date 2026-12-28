import { ProblemCode } from '@minomarkt/shared/problems';
import { OrderState, RefundState } from '@minomarkt/shared/values/order';
import { describe, expect, it, vi } from 'vitest';

import { readProblem } from '~/lib/problem';
import {
    AgainWay,
    requireStockAnswers,
    wayToTryAgain,
} from '~/workflows/staff-orders/confirm-refund';

vi.mock('~/workflows/orders/whole-order', () => ({
    withMoneyFirst: (_orderId: string, steps: () => unknown) => steps(),
    withWholeOrder: (_orderId: string, steps: () => unknown) => steps(),
}));
vi.mock('~/workflows/messages/raise-alert', () => ({
    raiseAlert: vi.fn(),
    raiseAlertAlone: vi.fn(),
}));
vi.mock('~/workflows/messages/queue-message', () => ({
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
        let refusal: unknown;
        try {
            requireStockAnswers({ stockQuestions }, []);
        } catch (error) {
            refusal = error;
        }
        expect(readProblem(refusal)?.code).toBe(ProblemCode.DetailsMissing);
    });
});
