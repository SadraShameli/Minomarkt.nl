import type { MedusaContainer } from '@medusajs/framework/types';
import {
    ApplicationMethodAllocation,
    ApplicationMethodType,
    ContainerRegistrationKeys,
    PromotionStatus,
} from '@medusajs/framework/utils';
import { DiscountKind, toCents } from '@minomarkt/money';
import { addMinutes, dayOf } from '@minomarkt/shared/dates';
import type { CouponConditions } from '@minomarkt/shared/shapes/coupon';
import { CouponUseState } from '@minomarkt/shared/values/order';
import { z } from 'zod';

import { COUPONS_MODULE } from '../../../modules/coupons/index.ts';
import type { CouponsService } from '../../../modules/coupons/service.ts';
import { kindOf, readAllowedEmails } from '../../cart/check-coupon.ts';
import type { CouponDiscount, CouponInput } from '../coupon-input.ts';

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

export interface CouponRow extends CouponInput {
    readonly campaignId: string | null;
    readonly endsAt: Date | null;
    readonly isOn: boolean;
    readonly madeAt: Date;
    readonly promotionId: string;
    readonly ruleId: string;
    readonly startsAt: Date | null;
}

type RuleRow = Awaited<ReturnType<CouponsService['listCouponRules']>>[number];

function discountOf({
    application_method: method,
}: StoredPromotion): CouponDiscount {
    const kind = kindOf(method);
    const value = toCents(method.value);
    return kind === DiscountKind.Percent
        ? { kind, percentHundredths: value }
        : { amountCents: value, kind };
}

function conditionsOf(rule: RuleRow): CouponConditions {
    return {
        allowedEmails: readAllowedEmails(rule.allowed_emails),
        maximumCents: rule.maximum_cents,
        maximumPieces: rule.max_items,
        minimumCents: rule.minimum_cents,
        notCategoryIds: rule.not_categories,
        notDishIds: rule.not_dishes,
        notWithOffers: rule.not_with_offers,
        onlyCategoryIds: rule.only_categories,
        onlyDishIds: rule.only_dishes,
        standsAlone: rule.stands_alone,
        timesInTotal: rule.times_in_total,
        timesPerPerson: rule.times_per_person,
    };
}

function toCouponRow(promotion: StoredPromotion, rule: RuleRow): CouponRow {
    const { campaign, code, created_at: madeAt, id, status } = promotion;
    const startsAt = campaign?.starts_at ?? null;
    const endsAt = campaign?.ends_at ?? null;
    return {
        campaignId: campaign?.id ?? null,
        code,
        conditions: conditionsOf(rule),
        discount: discountOf(promotion),
        endsAt,
        endsOn: endsAt && dayOf(addMinutes(endsAt, -1)),
        isOn: status === PromotionStatus.ACTIVE,
        isWelcome: rule.welcome_offer,
        madeAt,
        note: rule.note ?? '',
        promotionId: id,
        ruleId: rule.id,
        startsAt,
        startsOn: startsAt && dayOf(startsAt),
    };
}

export async function readCouponRows(
    scope: MedusaContainer,
    filters: Readonly<Record<string, unknown>> = {},
): Promise<CouponRow[]> {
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
        const rule = rules.find((row) => row.promotion_id === promotion.id);
        return rule ? [toCouponRow(promotion, rule)] : [];
    });
}

export async function findCouponRow(
    scope: MedusaContainer,
    promotionId: string,
): Promise<CouponRow | null> {
    const [row] = await readCouponRows(scope, { id: promotionId });
    return row ?? null;
}

export async function wasCouponUsed(
    scope: MedusaContainer,
    promotionId: string,
): Promise<boolean> {
    const [use] = await scope
        .resolve<CouponsService>(COUPONS_MODULE)
        .listCouponUses(
            {
                $or: [
                    { order_id: { $ne: null } },
                    { state: { $ne: CouponUseState.GivenBack } },
                ],
                promotion_id: promotionId,
            },
            { select: ['id'], take: 1 },
        );
    return use !== undefined;
}
