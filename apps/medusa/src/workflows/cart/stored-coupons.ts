import type { InferTypeOf, MedusaContainer } from '@medusajs/framework/types';
import {
    ApplicationMethodAllocation,
    ApplicationMethodType,
    ContainerRegistrationKeys,
    PromotionStatus,
} from '@medusajs/framework/utils';
import { DiscountKind, toCents } from '@minomarkt/money';
import { z } from 'zod';

import { COUPONS_MODULE } from '~/modules/coupons/index';
import type { CouponRule } from '~/modules/coupons/models/coupon-rule';
import type { CouponsService } from '~/modules/coupons/service';
import { decryptText } from '~/modules/system/settings/cipher';

const moment = z.coerce.date().nullable();

const StoredPromotions = z.array(
    z.object({
        application_method: z.object({
            allocation: z.enum(ApplicationMethodAllocation).nullable(),
            type: z.enum(ApplicationMethodType),
            value: z.union([z.number(), z.string()]),
        }),
        campaign: z
            .object({ ends_at: moment, id: z.string(), starts_at: moment })
            .nullish(),
        code: z.string(),
        created_at: z.coerce.date(),
        id: z.string(),
        status: z.enum(PromotionStatus),
    }),
);

type StoredPromotion = z.infer<typeof StoredPromotions>[number];

type Rule = InferTypeOf<typeof CouponRule>;

export interface StoredCoupon {
    readonly allowedEmails: readonly string[];
    readonly campaignId: string | null;
    readonly code: string;
    readonly endsAt: Date | null;
    readonly isOn: boolean;
    readonly kind: DiscountKind;
    readonly madeAt: Date;
    readonly promotionId: string;
    readonly rule: Rule;
    readonly startsAt: Date | null;
    readonly value: number;
}

export function kindOf({
    allocation,
    type,
}: StoredPromotion['application_method']): DiscountKind {
    if (type === ApplicationMethodType.PERCENTAGE) {
        return DiscountKind.Percent;
    }
    return allocation === ApplicationMethodAllocation.ACROSS
        ? DiscountKind.Fixed
        : DiscountKind.PerProduct;
}

export function readAllowedEmails(stored: string | null): string[] {
    return stored === null
        ? []
        : decryptText(stored)
              .split('\n')
              .map((entry) => entry.trim().toLowerCase())
              .filter(Boolean);
}

export async function readStoredCoupons(
    scope: MedusaContainer,
    filters: Readonly<Record<string, unknown>>,
): Promise<StoredCoupon[]> {
    const { data } = await scope
        .resolve(ContainerRegistrationKeys.QUERY)
        .graph({
            entity: 'promotion',
            fields: [
                'id',
                'code',
                'status',
                'created_at',
                'application_method.allocation',
                'application_method.type',
                'application_method.value',
                'campaign.id',
                'campaign.starts_at',
                'campaign.ends_at',
            ],
            filters,
            pagination: { order: { created_at: 'DESC' }, skip: 0 },
        });
    const promotions = StoredPromotions.parse(data);
    if (promotions.length === 0) {
        return [];
    }
    const rules = await scope
        .resolve<CouponsService>(COUPONS_MODULE)
        .listCouponRules({ promotion_id: promotions.map(({ id }) => id) });
    return promotions.flatMap((promotion) => {
        const { application_method: method, campaign, id } = promotion;
        const rule = rules.find(({ promotion_id }) => promotion_id === id);
        return rule === undefined
            ? []
            : [
                  {
                      allowedEmails: readAllowedEmails(rule.allowed_emails),
                      campaignId: campaign?.id ?? null,
                      code: promotion.code,
                      endsAt: campaign?.ends_at ?? null,
                      isOn: promotion.status === PromotionStatus.ACTIVE,
                      kind: kindOf(method),
                      madeAt: promotion.created_at,
                      promotionId: id,
                      rule,
                      startsAt: campaign?.starts_at ?? null,
                      value: toCents(method.value),
                  },
              ];
    });
}
