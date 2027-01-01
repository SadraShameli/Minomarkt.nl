import type { MedusaContainer } from '@medusajs/framework/types';
import { ContainerRegistrationKeys, Modules } from '@medusajs/framework/utils';
import {
    createStep,
    createWorkflow,
    StepResponse,
    type WorkflowData,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';
import { subDays, subHours } from 'date-fns';
import { z } from 'zod';

import { withCartLock } from '~/lib/locks';
import { COUPONS_MODULE } from '~/modules/coupons/index';
import type { CouponsService } from '~/modules/coupons/service';
import { PICKUP_MODULE } from '~/modules/pickup/index';
import type { PickupService } from '~/modules/pickup/service';
import { readSettings } from '~/modules/system/settings/read';
import { readCartStay } from '~/workflows/cart/cart-end';

import { forEachRow, ROWS_AT_ONCE } from './batches';
import { linksOf, SideOf } from './module-links';

const Collections = z.array(z.object({ payment_collection_id: z.string() }));

const StoredCarts = z.array(
    z.object({
        billing_address_id: z.string().nullish(),
        shipping_address_id: z.string().nullish(),
    }),
);

const HOURS_AFTER_COOKIE = 1;

const OldCarts = z.array(
    z.object({ id: z.string(), kept_until: z.string().nullable() }),
);

function isKept(keptUntil: string | null): boolean {
    return new Date(keptUntil ?? 0) >= subHours(new Date(), HOURS_AFTER_COOKIE);
}

export async function removeCarts(
    scope: MedusaContainer,
    cartIds: readonly string[],
): Promise<void> {
    if (cartIds.length === 0) {
        return;
    }
    const ofCarts = { cart_id: [...cartIds] };
    const carts = scope.resolve(Modules.CART);
    const collections = linksOf(scope, SideOf.Cart, SideOf.PaymentCollection);
    const [rows, collectionLinks] = await Promise.all([
        carts.listCarts(
            { id: [...cartIds] },
            {
                select: ['id', 'billing_address_id', 'shipping_address_id'],
                withDeleted: true,
            },
        ),
        collections.list(ofCarts, { withDeleted: true }),
    ]);
    const addressIds = StoredCarts.parse(rows).flatMap((cart) =>
        [cart.billing_address_id, cart.shipping_address_id].filter(
            (id) => typeof id === 'string',
        ),
    );
    await scope
        .resolve(Modules.PAYMENT)
        .deletePaymentCollections(
            Collections.parse(collectionLinks).map(
                (link) => link.payment_collection_id,
            ),
        );
    await scope
        .resolve<PickupService>(PICKUP_MODULE)
        .deletePickupBookings({ ...ofCarts, order_id: null });
    await scope
        .resolve<CouponsService>(COUPONS_MODULE)
        .deleteCouponUses({ ...ofCarts, order_id: null });
    await carts.deleteAddresses(addressIds);
    await carts.deleteCarts([...cartIds]);
    await collections.delete(ofCarts);
    await linksOf(scope, SideOf.Cart, SideOf.Promotion).delete(ofCarts);
}

async function removeCart(
    scope: MedusaContainer,
    cartId: string,
): Promise<boolean> {
    const [stay, orders] = await Promise.all([
        readCartStay(scope, cartId),
        linksOf(scope, SideOf.Order, SideOf.Cart).list({ cart_id: cartId }),
    ]);
    if (stay === null || orders.length > 0 || isKept(stay.keptUntil)) {
        return false;
    }
    await removeCarts(scope, [cartId]);
    return true;
}

const removeCartStep = createStep(
    'remove-cart',
    async ({ cartId }: { cartId: string }, { container }) =>
        new StepResponse(await removeCart(container, cartId)),
);

const removeOldCart = createWorkflow(
    'remove-old-cart',
    (input: WorkflowData<{ cartId: string }>) =>
        new WorkflowResponse(
            withCartLock(input.cartId, () => removeCartStep(input)),
        ),
);

export async function removeOldCarts(scope: MedusaContainer): Promise<number> {
    const database = scope.resolve(ContainerRegistrationKeys.PG_CONNECTION);
    const { cartDays } = await readSettings(SettingGroup.Ordering);
    const before = subDays(new Date(), cartDays);
    return forEachRow(
        async ({ id: { $gt: last } }) =>
            OldCarts.parse(
                await database('cart')
                    .select(
                        'id',
                        database.raw(
                            `"metadata" #>> '{shop,keptUntil}' as "kept_until"`,
                        ),
                    )
                    .whereNull('completed_at')
                    .whereNull('deleted_at')
                    .where('updated_at', '<', before)
                    .where('id', '>', last)
                    .orderBy('id')
                    .limit(ROWS_AT_ONCE),
            ),
        async ({ id: cartId, kept_until: keptUntil }) => {
            if (isKept(keptUntil)) {
                return false;
            }
            const { result } = await removeOldCart(scope).run({
                input: { cartId },
            });
            return result;
        },
    );
}
