import { OrderState } from '@minomarkt/shared/values/order';
import { describe, expect, it } from 'vitest';

import { MoveBody } from '../../../src/workflows/staff-orders/move-with-question.ts';
import {
    MOST_ORDERS,
    StepManyBody,
} from '../../../src/workflows/staff-orders/step-many.ts';

function accepts(count: number, id = (place: number) => `order_${place}`) {
    return StepManyBody.safeParse({
        orders: Array.from({ length: count }, (_, place) => ({
            orderId: id(place),
            seenState: OrderState.Received,
        })),
        to: OrderState.Preparing,
    }).success;
}

describe('the content of a step for several orders', () => {
    it('holds 1 to 50 orders, each once', () => {
        expect(accepts(0)).toBe(false);
        expect(accepts(1)).toBe(true);
        expect(accepts(MOST_ORDERS)).toBe(true);
        expect(accepts(MOST_ORDERS + 1)).toBe(false);
        expect(accepts(2, () => 'order_same')).toBe(false);
    });

    it('never mixes a code with other content', () => {
        const confirmation = 'invented-code';
        expect(StepManyBody.safeParse({ confirmation }).success).toBe(true);
        for (const body of [StepManyBody, MoveBody]) {
            expect(
                body.safeParse({ confirmation, to: OrderState.Ready }).success,
            ).toBe(false);
        }
    });
});
