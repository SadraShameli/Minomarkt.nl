import type { MedusaContainer } from '@medusajs/framework/types';
import {
    ApplicationMethodAllocation,
    ApplicationMethodTargetType,
    ApplicationMethodType,
    PromotionStatus,
    PromotionType,
} from '@medusajs/framework/utils';
import { DiscountKind, toCents } from '@minomarkt/money';
import { addMinutes, dayOf } from '@minomarkt/shared/dates';
import { DetailFault, ProblemCode } from '@minomarkt/shared/problems';
import type { Day } from '@minomarkt/shared/shapes/basics';
import { z } from 'zod';

import { throwProblem } from '../../lib/problem.ts';
import { kindOf } from '../cart/check-coupon.ts';
import { readBody } from '../settings/input.ts';
import { CouponWork, savedStateOf } from './check-coupon-change.ts';
import { CouponInput } from './coupon-input.ts';
import { findCouponRow } from './read/coupon-rows.ts';
import type { StaffAct } from './staff-act.ts';
import { askCoupon } from './start-coupon.ts';

const EXPLANATION = [
    'Er is nog niets veranderd. Maak of wijzig deze code met de knop op de pagina Kortingscodes.',
];

const NO_CONDITIONS: CouponInput['conditions'] = {
    allowedEmails: [],
    maximumCents: null,
    maximumPieces: null,
    minimumCents: null,
    notCategoryIds: [],
    notDishIds: [],
    notWithOffers: false,
    onlyCategoryIds: [],
    onlyDishIds: [],
    standsAlone: false,
    timesInTotal: null,
    timesPerPerson: null,
};

const Moment = z.coerce.date().nullish();

const MedusaMethod = z.looseObject({
    allocation: z.enum(ApplicationMethodAllocation).optional(),
    type: z.enum(ApplicationMethodType).optional(),
    value: z.number().optional(),
});

const MedusaPromotion = z.looseObject({
    application_method: MedusaMethod.optional(),
    campaign: z
        .looseObject({ ends_at: Moment, starts_at: Moment })
        .optional(),
    code: z.string().optional(),
    status: z.enum(PromotionStatus).optional(),
});

type MedusaPromotion = z.infer<typeof MedusaPromotion>;

const KNOWN: ReadonlySet<string> = new Set([
    'application_method.allocation',
    'application_method.type',
    'application_method.value',
    'campaign.campaign_identifier',
    'campaign.ends_at',
    'campaign.name',
    'campaign.starts_at',
    'code',
    'status',
]);

const HARMLESS: Readonly<Record<string, unknown>> = {
    'application_method.currency_code': 'eur',
    'application_method.target_type': ApplicationMethodTargetType.ITEMS,
    is_automatic: false,
    is_tax_inclusive: true,
    type: PromotionType.STANDARD,
};

function isEmpty(value: unknown): boolean {
    return (
        value === undefined ||
        value === null ||
        value === '' ||
        (Array.isArray(value) && value.length === 0)
    );
}

export function unknownFieldsOf(promotion: MedusaPromotion): string[] {
    const { application_method: method, campaign, ...rest } = promotion;
    const named = [
        ...Object.entries(rest),
        ...Object.entries(method ?? {}).map(
            ([name, value]) => [`application_method.${name}`, value] as const,
        ),
        ...Object.entries(campaign ?? {}).map(
            ([name, value]) => [`campaign.${name}`, value] as const,
        ),
    ];
    return named
        .filter(
            ([name, value]) =>
                !KNOWN.has(name) &&
                !isEmpty(value) &&
                HARMLESS[name] !== value,
        )
        .map(([name]) => name);
}

function readPromotion(body: unknown): MedusaPromotion {
    const promotion = readBody(MedusaPromotion, body);
    const unknown = unknownFieldsOf(promotion);
    return unknown.length === 0
        ? promotion
        : throwProblem(ProblemCode.DetailsMissing, {
              fields: unknown.map((field) => ({
                  fault: DetailFault.Invalid,
                  field,
              })),
          });
}

function centsOf(value: number): number {
    try {
        return toCents(value);
    } catch (error) {
        if (error instanceof RangeError) {
            return throwProblem(ProblemCode.DetailsMissing, {
                fields: [{ fault: DetailFault.Invalid, field: 'discount' }],
            });
        }
        throw error;
    }
}

function dayBefore(end: Date | null | undefined): Day | null {
    return end ? dayOf(addMinutes(end, -1)) : null;
}

export function toCouponInput(
    { application_method: method, campaign, code }: MedusaPromotion,
    stored: CouponInput | null,
): CouponInput {
    const type = method?.type;
    const value = method?.value;
    const kind =
        type === undefined
            ? stored?.discount.kind
            : kindOf({
                  allocation: method?.allocation ?? null,
                  type,
                  value: value ?? 0,
              });
    const cents = value === undefined ? undefined : centsOf(value);
    const discount =
        cents === undefined && kind === stored?.discount.kind
            ? stored?.discount
            : kind === DiscountKind.Percent
              ? { kind, percentHundredths: cents }
              : { amountCents: cents, kind };
    return readBody(CouponInput, {
        code: code ?? stored?.code,
        conditions: stored?.conditions ?? NO_CONDITIONS,
        discount,
        endsOn:
            campaign?.ends_at === undefined
                ? (stored?.endsOn ?? null)
                : dayBefore(campaign.ends_at),
        isWelcome: stored?.isWelcome ?? false,
        note: stored?.note ?? '',
        startsOn:
            campaign?.starts_at === undefined
                ? (stored?.startsOn ?? null)
                : campaign.starts_at && dayOf(campaign.starts_at),
    });
}

export function askMedusaCoupon(
    scope: MedusaContainer,
    act: StaffAct,
    body: unknown,
): Promise<never> {
    const promotion = readPromotion(body);
    return askCoupon(
        scope,
        act,
        {
            coupon: toCouponInput(promotion, null),
            promotionId: null,
            work: CouponWork.Make,
        },
        EXPLANATION,
    );
}

export async function askMedusaCouponChange(
    scope: MedusaContainer,
    act: StaffAct,
    promotionId: string,
    body: unknown,
): Promise<never> {
    const { status, ...promotion } = readPromotion(body);
    const stored = await findCouponRow(scope, promotionId);
    if (stored === null) {
        return throwProblem(ProblemCode.NotFound, {});
    }
    const isOnlyStopped =
        status !== undefined &&
        status !== PromotionStatus.ACTIVE &&
        Object.keys(promotion).length === 0;
    if (isOnlyStopped) {
        return askCoupon(
            scope,
            act,
            { promotionId, work: CouponWork.Stop },
            EXPLANATION,
        );
    }
    if (status !== undefined && status !== PromotionStatus.ACTIVE) {
        throwProblem(ProblemCode.DetailsMissing, {
            fields: [{ fault: DetailFault.Invalid, field: 'status' }],
        });
    }
    return askCoupon(
        scope,
        act,
        {
            coupon: toCouponInput(promotion, stored),
            promotionId,
            seen: savedStateOf(stored),
            switchOn: status === PromotionStatus.ACTIVE,
            work: CouponWork.Change,
        },
        EXPLANATION,
    );
}

export function askMedusaCouponRemoval(
    scope: MedusaContainer,
    act: StaffAct,
    promotionId: string,
): Promise<never> {
    return askCoupon(
        scope,
        act,
        { promotionId, work: CouponWork.Delete },
        EXPLANATION,
    );
}
