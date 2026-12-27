import type { MedusaContainer } from '@medusajs/framework/types';
import { ContainerRegistrationKeys, Modules } from '@medusajs/framework/utils';

type LinkSide = readonly [module: string, key: string];

export const SideOf = {
    Cart: [Modules.CART, 'cart_id'],
    Fulfillment: [Modules.FULFILLMENT, 'fulfillment_id'],
    Order: [Modules.ORDER, 'order_id'],
    PaymentCollection: [Modules.PAYMENT, 'payment_collection_id'],
    Promotion: [Modules.PROMOTION, 'promotion_id'],
} as const satisfies Readonly<Record<string, LinkSide>>;

export function linksOf(
    scope: MedusaContainer,
    [first, firstKey]: LinkSide,
    [second, secondKey]: LinkSide,
) {
    const links = scope
        .resolve(ContainerRegistrationKeys.LINK)
        .getLinkModule(first, firstKey, second, secondKey);
    if (links === undefined) {
        throw new Error(`No links between ${first} and ${second}`);
    }
    return links;
}
