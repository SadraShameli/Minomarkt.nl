import { LimitName } from '@minomarkt/shared/limits';
import { ProblemCode } from '@minomarkt/shared/problems';
import { CartSubject } from '@minomarkt/shared/values/order';
import { describe, expect, it } from 'vitest';

import {
    afterRefusal,
    afterReopening,
    AfterPress,
} from '~/features/order/press-answer';

const NOTHING_CHANGED = { changes: [], points: null };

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

describe('after opening the cart again', () => {
    it('has nothing to say when all came along', () => {
        expect(afterReopening(NOTHING_CHANGED, 0)).toEqual({
            after: AfterPress.ToCart,
            messages: [],
        });
    });

    it('names once what did not come along', () => {
        const change = {
            name: 'Kapsalon',
            problem: {
                code: ProblemCode.DishGone,
                values: { dish: { id: 'dish_1', name: 'Kapsalon' } },
            },
            subject: CartSubject.Dish,
        } as const;
        expect(
            afterReopening({ changes: [change, change], points: null }, 100),
        ).toMatchObject({
            messages: [
                { kind: 'info' },
                { text: expect.stringContaining('Mino Punten') },
            ],
        });
    });
});
