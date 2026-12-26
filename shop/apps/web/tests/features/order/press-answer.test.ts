import { LimitName } from '@minomarkt/shared/limits';
import { ProblemCode } from '@minomarkt/shared/problems';
import { describe, expect, it } from 'vitest';

import { afterRefusal, AfterPress } from '~/features/order/press-answer';

describe('after a refused press', () => {
    it('asks again with the same key when no answer came', () => {
        expect(
            afterRefusal({ code: ProblemCode.Busy, values: {} }),
        ).toMatchObject({ after: AfterPress.Stay, isUnknown: true });
    });

    it('says that there were too many', () => {
        expect(
            afterRefusal({
                code: ProblemCode.TooManyAttempts,
                values: { limit: LimitName.Reorder, waitSeconds: 60 },
            }),
        ).toMatchObject({
            isUnknown: false,
            text: 'Te veel aanvragen. Probeer het later opnieuw.',
        });
    });

    it('stays when ordering is off, so the order can still be paid', () => {
        expect(
            afterRefusal({
                code: ProblemCode.OrderingOff,
                values: { reopensAt: null },
            }),
        ).toMatchObject({
            after: AfterPress.Stay,
            text: 'Online bestellen staat op dit moment uit.',
        });
    });

    it('shows the order when it changed meanwhile', () => {
        expect(
            afterRefusal({ code: ProblemCode.NotFound, values: {} }),
        ).toEqual({ after: AfterPress.LookAgain });
    });
});
