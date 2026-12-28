import { ProblemCode } from '@minomarkt/shared/problems';
import {
    OrderState,
    PaymentOutcome,
    PaymentState,
} from '@minomarkt/shared/values/order';
import { describe, expect, it, vi } from 'vitest';

import { throwProblem } from '~/lib/problem';
import { isPaidButNotSettled } from '~/workflows/payments/attempts';
import { hasEnded, mayPayAgain } from '~/workflows/payments/expire-hold';
import { isCouponGone } from '~/workflows/payments/take-again';

vi.mock('~/modules/system/settings/read', () => ({
    readKey: vi.fn(),
    readSettings: vi.fn(),
}));

const NOW = new Date('2027-01-09T16:00:00Z');
const waiting = {
    state: OrderState.WaitingForPayment,
    hold_until: new Date('2027-01-09T15:59:00Z'),
};

describe('hasEnded', () => {
    it('ends the hold of an order that waits for payment (6)', () => {
        expect(hasEnded(waiting, NOW)).toBe(true);
        expect(
            hasEnded(
                { ...waiting, hold_until: new Date('2027-01-09T16:01:00Z') },
                NOW,
            ),
        ).toBe(false);
    });

    it('never ends an order that is received or to be paid later', () => {
        expect(hasEnded({ ...waiting, hold_until: null }, NOW)).toBe(false);
        expect(hasEnded({ ...waiting, state: OrderState.Received }, NOW)).toBe(
            false,
        );
    });
});

describe('isPaidButNotSettled', () => {
    it('holds back the end only until the payment was judged (45)', () => {
        const paid = { paid_at: NOW, state: PaymentState.Paid };
        const { None, PaidBack, Shown } = PaymentOutcome;
        expect(isPaidButNotSettled({ ...paid, outcome: None })).toBe(true);
        expect(isPaidButNotSettled({ ...paid, outcome: Shown })).toBe(false);
        expect(isPaidButNotSettled({ ...paid, outcome: PaidBack })).toBe(false);
    });

    it('counts a replaced payment only once it is paid', () => {
        const replaced = {
            outcome: PaymentOutcome.None,
            state: PaymentState.Replaced,
        };
        expect(isPaidButNotSettled({ ...replaced, paid_at: NOW })).toBe(true);
        expect(isPaidButNotSettled({ ...replaced, paid_at: null })).toBe(false);
    });
});

describe('mayPayAgain', () => {
    it('offers to pay again until the pickup starts', () => {
        const pickup = { day: '2027-01-09', start: '17:15', end: '17:30' };
        expect(mayPayAgain(pickup, NOW)).toBe(true);
        expect(mayPayAgain({ ...pickup, start: '17:00' }, NOW)).toBe(false);
        expect(mayPayAgain(null, NOW)).toBe(false);
    });
});

describe('isCouponGone', () => {
    function thrown(work: () => unknown): unknown {
        try {
            work();
        } catch (error) {
            return error;
        }
        return null;
    }

    it('skips only a coupon whose rule was deleted', () => {
        const code = 'VERZONNEN';
        expect(
            isCouponGone(
                thrown(() => throwProblem(ProblemCode.CouponUnknown, { code })),
            ),
        ).toBe(true);
        expect(
            isCouponGone(
                thrown(() => throwProblem(ProblemCode.CouponUsed, { code })),
            ),
        ).toBe(false);
    });
});
