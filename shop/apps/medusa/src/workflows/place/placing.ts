import { Modules } from '@medusajs/framework/utils';
import { createStep, StepResponse } from '@medusajs/framework/workflows-sdk';
import { LineAmounts } from '@minomarkt/shared/shapes/amounts';
import { Cents, Day } from '@minomarkt/shared/shapes/basics';
import { LineChoices } from '@minomarkt/shared/shapes/choices';
import {
    OrderMeasuring,
    OrderOrigin,
} from '@minomarkt/shared/shapes/measuring';
import { Actor } from '@minomarkt/shared/shapes/staff';
import { WayToPay } from '@minomarkt/shared/values/order';
import { Channel } from '@minomarkt/shared/values/people';
import { z } from 'zod';

export const Placing = z.object({
    actor: Actor,
    channel: z.enum([Channel.Site, Channel.Dashboard]),
    way: z.enum(WayToPay),
    paysOnline: z.boolean(),
    origin: OrderOrigin,
    measuring: OrderMeasuring.nullable(),
    preorderDay: Day.nullable(),
    totalCents: Cents,
    lines: z.array(
        z.object({
            position: z.int().nonnegative(),
            name: z.string(),
            choices: LineChoices,
            amounts: LineAmounts,
            depositInPriceCents: Cents,
        }),
    ),
});
export type Placing = z.infer<typeof Placing>;

export interface PlacingOfCart {
    readonly cartId: string;
    readonly placing: Placing;
}

const NOTHING = '';

export const savePlacing = createStep(
    'save-placing',
    async ({ cartId, placing }: PlacingOfCart, { container }) => {
        await container
            .resolve(Modules.CART)
            .updateCarts(cartId, { metadata: { placing } });
        return new StepResponse(undefined, cartId);
    },
    async (cartId, { container }) => {
        if (cartId) {
            await container
                .resolve(Modules.CART)
                .updateCarts(cartId, { metadata: { placing: NOTHING } });
        }
    },
);
