import type { MedusaContainer } from '@medusajs/framework/types';
import { ContainerRegistrationKeys } from '@medusajs/framework/utils';
import { CouponUseState } from '@minomarkt/shared/values/order';
import { z } from 'zod';

import { COUPONS_MODULE } from '../../../../modules/coupons/index.ts';
import type { CouponsService } from '../../../../modules/coupons/service.ts';

const Promotion = z.object({
    id: z.string(),
    code: z.string(),
    created_at: z.coerce.date(),
    application_method: z
        .object({ type: z.string().nullish(), value: z.coerce.number() })
        .nullish(),
    campaign: z.object({ ends_at: z.coerce.date().nullish() }).nullish(),
});
export type Promotion = z.infer<typeof Promotion>;

export interface CouponOfOrder {
    readonly orderId: string;
    readonly promotion: Promotion | null;
    readonly promotionId: string;
}

export async function readCouponsOfOrders(
    scope: MedusaContainer,
    orderIds: readonly string[],
): Promise<CouponOfOrder[]> {
    const uses = await scope
        .resolve<CouponsService>(COUPONS_MODULE)
        .listCouponUses(
            { order_id: [...orderIds], state: CouponUseState.Used },
            { order: { created_at: 'ASC', id: 'ASC' } },
        );
    if (uses.length === 0) {
        return [];
    }
    const { data } = await scope
        .resolve(ContainerRegistrationKeys.QUERY)
        .graph({
            entity: 'promotion',
            fields: [
                'id',
                'code',
                'created_at',
                'application_method.type',
                'application_method.value',
                'campaign.ends_at',
            ],
            filters: {
                id: [...new Set(uses.map(({ promotion_id }) => promotion_id))],
            },
        });
    const promotions = new Map(
        z
            .array(Promotion)
            .parse(data)
            .map((promotion) => [promotion.id, promotion]),
    );
    return uses.flatMap(({ order_id, promotion_id }) =>
        order_id === null
            ? []
            : [
                  {
                      orderId: order_id,
                      promotion: promotions.get(promotion_id) ?? null,
                      promotionId: promotion_id,
                  },
              ],
    );
}
