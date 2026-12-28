import type { MedusaContainer } from '@medusajs/framework/types';
import { DiscountKind } from '@minomarkt/money';
import { addMinutes, dayOf } from '@minomarkt/shared/dates';
import type { CouponConditions } from '@minomarkt/shared/shapes/coupon';
import { CouponUseState } from '@minomarkt/shared/values/order';

import { COUPONS_MODULE } from '~/modules/coupons/index';
import type { CouponsService } from '~/modules/coupons/service';
import {
    readStoredCoupons,
    type StoredCoupon,
} from '~/workflows/cart/stored-coupons';
import type {
    CouponDiscount,
    CouponInput,
} from '~/workflows/customers/coupon-input';

export interface CouponRow extends CouponInput {
    readonly campaignId: string | null;
    readonly endsAt: Date | null;
    readonly isOn: boolean;
    readonly madeAt: Date;
    readonly promotionId: string;
    readonly ruleId: string;
    readonly startsAt: Date | null;
}

function discountOf({ kind, value }: StoredCoupon): CouponDiscount {
    return kind === DiscountKind.Percent
        ? { kind, percentHundredths: value }
        : { amountCents: value, kind };
}

function conditionsOf({ allowedEmails, rule }: StoredCoupon): CouponConditions {
    return {
        allowedEmails: [...allowedEmails],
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

function toCouponRow(coupon: StoredCoupon): CouponRow {
    const { endsAt, rule, startsAt } = coupon;
    return {
        campaignId: coupon.campaignId,
        code: coupon.code,
        conditions: conditionsOf(coupon),
        discount: discountOf(coupon),
        endsAt,
        endsOn: endsAt && dayOf(addMinutes(endsAt, -1)),
        isOn: coupon.isOn,
        isWelcome: rule.welcome_offer,
        madeAt: coupon.madeAt,
        note: rule.note ?? '',
        promotionId: coupon.promotionId,
        ruleId: rule.id,
        startsAt,
        startsOn: startsAt && dayOf(startsAt),
    };
}

export async function readCouponRows(
    scope: MedusaContainer,
    filters: Readonly<Record<string, unknown>> = {},
): Promise<CouponRow[]> {
    return (await readStoredCoupons(scope, filters)).map(toCouponRow);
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
