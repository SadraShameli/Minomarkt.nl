import type { MedusaContainer } from '@medusajs/framework/types';
import { ActionKey, Moment } from '@minomarkt/shared/shapes/basics';
import type { OrderStepInput } from '@minomarkt/shared/shapes/order';
import { OrderState } from '@minomarkt/shared/values/order';
import { z } from 'zod';

import { handOver } from '../orders/hand-over.ts';
import { makeReady } from '../orders/make-ready.ts';
import { notPickedUp } from '../orders/not-picked-up.ts';
import { startPreparing } from '../orders/start-preparing.ts';

export const StaffStep = z.enum([
    OrderState.Preparing,
    OrderState.Ready,
    OrderState.PickedUp,
    OrderState.NotPickedUp,
]);
export type StaffStep = z.infer<typeof StaffStep>;

export const SeenOrder = z.strictObject({
    orderId: z.string().trim().min(1).max(200),
    seenState: z.enum(OrderState),
});
export type SeenOrder = z.infer<typeof SeenOrder>;

export const StepBody = z.strictObject({
    key: ActionKey,
    seenState: z.enum(OrderState),
    to: StaffStep,
});

export const DelayBody = z.strictObject({
    key: ActionKey,
    seenStart: Moment,
    seenState: z.enum(OrderState),
});

type Step = (scope: MedusaContainer, input: OrderStepInput) => Promise<unknown>;

const STEPS: Readonly<Record<StaffStep, Step>> = {
    [OrderState.Preparing]: (scope, input) =>
        startPreparing(scope).run({ input }),
    [OrderState.Ready]: (scope, input) => makeReady(scope).run({ input }),
    [OrderState.PickedUp]: handOver,
    [OrderState.NotPickedUp]: notPickedUp,
};

export async function takeStep(
    scope: MedusaContainer,
    to: StaffStep,
    input: OrderStepInput,
): Promise<void> {
    await STEPS[to](scope, input);
}
