import type { MedusaContainer } from '@medusajs/framework/types';
import { Modules } from '@medusajs/framework/utils';
import {
    createStep,
    createWorkflow,
    StepResponse,
    type WorkflowData,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';
import { subDays } from 'date-fns';
import { z } from 'zod';

import { withCartLock } from '../../../lib/locks.ts';
import { COUPONS_MODULE } from '../../../modules/coupons/index.ts';
import type { CouponsService } from '../../../modules/coupons/service.ts';
import { PICKUP_MODULE } from '../../../modules/pickup/index.ts';
import type { PickupService } from '../../../modules/pickup/service.ts';
import { readSettings } from '../../../modules/system/settings/read.ts';
import { forEachRow, ROWS_AT_ONCE } from './batches.ts';
import { linksOf, SideOf } from './module-links.ts';

const Collections = z.array(z.object({ payment_collection_id: z.string() }));

const StoredCart = z.object({
    customer_id: z.string().nullish(),
    items: z.array(z.object({ updated_at: z.coerce.date() })).optional(),
    updated_at: z.coerce.date(),
});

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
    const addressIds = rows.flatMap((cart) =>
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

async function hasAccount(
    scope: MedusaContainer,
    customerId: string | null | undefined,
): Promise<boolean> {
    if (!customerId) {
        return false;
    }
    const customers = await scope
        .resolve(Modules.CUSTOMER)
        .listCustomers(
            { has_account: true, id: customerId },
            { select: ['id'], take: 1 },
        );
    return customers.length > 0;
}

export async function removeCart(
    scope: MedusaContainer,
    cartId: string,
): Promise<boolean> {
    const { cartDays, cartDaysAccount } = await readSettings(
        SettingGroup.Ordering,
    );
    const [found] = await scope
        .resolve(Modules.CART)
        .listCarts({ id: cartId }, { relations: ['items'], take: 1 });
    const orders = await linksOf(scope, SideOf.Order, SideOf.Cart).list({
        cart_id: cartId,
    });
    if (found === undefined || orders.length > 0) {
        return false;
    }
    const cart = StoredCart.parse(found);
    const days = (await hasAccount(scope, cart.customer_id))
        ? cartDaysAccount
        : cartDays;
    const oldest = subDays(new Date(), days);
    const touches = [cart, ...(cart.items ?? [])];
    if (touches.some(({ updated_at }) => updated_at >= oldest)) {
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

export const removeOldCart = createWorkflow(
    'remove-old-cart',
    (input: WorkflowData<{ cartId: string }>) =>
        new WorkflowResponse(
            withCartLock(input.cartId, () => removeCartStep(input)),
        ),
);

export async function removeOldCarts(
    scope: MedusaContainer,
): Promise<number> {
    const carts = scope.resolve(Modules.CART);
    const { cartDays } = await readSettings(SettingGroup.Ordering);
    const untouched = {
        completed_at: null,
        updated_at: { $lt: subDays(new Date(), cartDays) },
    };
    return forEachRow(
        (after) =>
            carts.listCarts(
                { ...after, ...untouched } as Parameters<
                    typeof carts.listCarts
                >[0],
                { order: { id: 'ASC' }, select: ['id'], take: ROWS_AT_ONCE },
            ),
        async ({ id: cartId }) => {
            const { result } = await removeOldCart(scope).run({
                input: { cartId },
            });
            return result;
        },
    );
}
