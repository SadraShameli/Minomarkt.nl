import type { MedusaContainer } from '@medusajs/framework/types';
import { createStep, StepResponse } from '@medusajs/framework/workflows-sdk';
import type { Moment } from '@minomarkt/shared/shapes/basics';
import { BookingState, CouponUseState } from '@minomarkt/shared/values/order';

import { COUPONS_MODULE } from '../../modules/coupons/index.ts';
import type { CouponsService } from '../../modules/coupons/service.ts';
import { PICKUP_MODULE } from '../../modules/pickup/index.ts';
import type { PickupService } from '../../modules/pickup/service.ts';

interface FreedHolds {
    readonly bookingId: string | null;
    readonly coupons: readonly {
        readonly id: string;
        readonly state: CouponUseState;
        readonly holdUntil: Date | Moment | null;
    }[];
}

async function takeBack(
    scope: MedusaContainer,
    { bookingId, coupons }: FreedHolds,
): Promise<void> {
    if (bookingId !== null) {
        await scope.resolve<PickupService>(PICKUP_MODULE).updatePickupBookings({
            id: bookingId,
            state: BookingState.Active,
        });
    }
    await scope.resolve<CouponsService>(COUPONS_MODULE).updateCouponUses(
        coupons.map(({ holdUntil, id, state }) => ({
            id,
            state,
            hold_until: holdUntil === null ? null : new Date(holdUntil),
        })),
    );
}

export const freePlaceAndCoupons = createStep(
    'free-place-and-coupons',
    async ({ orderId }: { orderId: string }, { container }) => {
        const service = container.resolve<CouponsService>(COUPONS_MODULE);
        const uses = await service.listCouponUses({
            order_id: orderId,
            state: { $ne: CouponUseState.GivenBack },
        });
        const booking = await container
            .resolve<PickupService>(PICKUP_MODULE)
            .free(container, { orderId });
        const freed: FreedHolds = {
            bookingId: booking?.id ?? null,
            coupons: uses.map((use) => ({
                id: use.id,
                state: use.state,
                holdUntil: use.hold_until,
            })),
        };
        try {
            for (const use of uses) {
                await service.giveBack(container, {
                    promotionId: use.promotion_id,
                    orderId,
                });
            }
        } catch (error) {
            await takeBack(container, freed);
            throw error;
        }
        return new StepResponse(orderId, freed);
    },
    async (freed, { container }) => {
        if (freed) {
            await takeBack(container, freed);
        }
    },
);
