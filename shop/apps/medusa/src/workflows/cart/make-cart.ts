import { MedusaError, Modules } from '@medusajs/framework/utils';
import {
    createStep,
    createWorkflow,
    StepResponse,
    transform,
    type WorkflowData,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';
import {
    addShippingMethodToCartWorkflow,
    createCartWorkflow,
} from '@medusajs/medusa/core-flows';
import type { MakeCartInput } from '@minomarkt/shared/shapes/cart';
import { ActorKind } from '@minomarkt/shared/values/people';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';
import { z } from 'zod';

import { readSettings } from '../../modules/system/settings/read.ts';
import { firstEndOfCart } from './cart-end.ts';
import { NEW_NOTES } from './read-cart.ts';

const COUNTRY = 'nl';
const PICKUP_TYPE = 'pickup';

const StoreOfShop = z.object({
    default_region_id: z.string(),
    default_sales_channel_id: z.string(),
});

const readCartBase = createStep(
    'read-cart-base',
    async ({ hasAccount }: { hasAccount: boolean }, { container }) => {
        const [[store], [pickup], { address }, keptUntil] = await Promise.all([
            container.resolve(Modules.STORE).listStores(),
            container.resolve(Modules.FULFILLMENT).listShippingOptions({
                service_zone: { fulfillment_set: { type: PICKUP_TYPE } },
            }),
            readSettings(SettingGroup.Company),
            firstEndOfCart(hasAccount),
        ]);
        if (pickup === undefined) {
            throw new MedusaError(
                MedusaError.Types.UNEXPECTED_STATE,
                'The shop has no way to pick up an order.',
            );
        }
        const { default_region_id, default_sales_channel_id } =
            StoreOfShop.parse(store);
        return new StepResponse({
            address: {
                address_1: address.street,
                city: address.city,
                country_code: COUNTRY,
                postal_code: address.postcode,
            },
            keptUntil,
            pickupId: pickup.id,
            regionId: default_region_id,
            salesChannelId: default_sales_channel_id,
        });
    },
);

export const makeCart = createWorkflow(
    'make-cart',
    (input: WorkflowData<MakeCartInput>) => {
        const base = readCartBase(
            transform({ input }, (data) => ({
                hasAccount: data.input.actor.kind === ActorKind.Customer,
            })),
        );
        const cart = createCartWorkflow.runAsStep({
            input: transform({ base, input }, (data) => ({
                metadata: {
                    shop: { ...NEW_NOTES, keptUntil: data.base.keptUntil },
                },
                region_id: data.base.regionId,
                sales_channel_id: data.base.salesChannelId,
                shipping_address: data.base.address,
                ...(data.input.actor.kind === ActorKind.Customer && {
                    customer_id: data.input.actor.customerId,
                }),
            })),
        });
        addShippingMethodToCartWorkflow.runAsStep({
            input: transform({ base, cart }, (data) => ({
                cart_id: data.cart.id,
                options: [{ id: data.base.pickupId }],
            })),
        });
        return new WorkflowResponse({ cartId: cart.id });
    },
);
