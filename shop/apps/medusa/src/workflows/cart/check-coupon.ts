import type { InferTypeOf, MedusaContainer } from '@medusajs/framework/types';
import {
    ApplicationMethodAllocation,
    ApplicationMethodType,
    ContainerRegistrationKeys,
    PromotionStatus,
} from '@medusajs/framework/utils';
import {
    type Discount,
    DiscountKind,
    priceOfPiece,
    toCents,
} from '@minomarkt/money';
import {
    CouponAddress,
    CouponMoment,
    ProblemCode,
    type ShopProblem,
} from '@minomarkt/shared/problems';
import { z } from 'zod';

import { personKeys } from '../../lib/person-key.ts';
import { throwProblem } from '../../lib/problem.ts';
import { COUPONS_MODULE } from '../../modules/coupons/index.ts';
import type { CouponRule } from '../../modules/coupons/models/coupon-rule.ts';
import type {
    CouponCounts,
    CouponPerson,
    CouponsService,
} from '../../modules/coupons/service.ts';
import { paidBefore } from '../../modules/orders/paid-before.ts';
import { decryptText } from '../../modules/system/settings/cipher.ts';
import type { CartRow, ShopCart } from './read-cart.ts';

export const SHOP_COUPONS = 'shop_coupons';
export const CHECKED_COUPONS = { shop_checked_coupons: true } as const;

type Rule = InferTypeOf<typeof CouponRule>;

type CouponLine = Pick<
    CartRow,
    'categoryIds' | 'choices' | 'dishCents' | 'dishId' | 'isOffer' | 'pieces'
> & { readonly id: string };

export interface Coupon {
    readonly allowedEmails: readonly string[];
    readonly code: string;
    readonly endsAt: Date | null;
    readonly kind: DiscountKind;
    readonly promotionId: string;
    readonly rule: Pick<
        Rule,
        | 'max_items'
        | 'maximum_cents'
        | 'minimum_cents'
        | 'not_categories'
        | 'not_dishes'
        | 'not_with_offers'
        | 'only_categories'
        | 'only_dishes'
        | 'stands_alone'
        | 'times_in_total'
        | 'times_per_person'
        | 'welcome_offer'
    >;
    readonly startsAt: Date | null;
    readonly value: number;
}

export interface CouponSituation {
    readonly addresses: readonly string[];
    readonly emailKeys: readonly string[];
    readonly hasPaidBefore: boolean;
    readonly lines: readonly CouponLine[];
    readonly now: Date;
    readonly others: readonly Coupon[];
    readonly use: CouponCounts;
}

export interface CheckedCoupon {
    readonly code: string;
    readonly discount: Discount | null;
    readonly problem: ShopProblem | null;
    readonly promotionId: string | null;
}

const Address = z.string().trim().toLowerCase().pipe(z.email());

const CodesFound = z.array(z.object({ code: z.string() }));

const StoredPromotions = z.array(
    z.object({
        id: z.string(),
        code: z.string(),
        application_method: z.object({
            allocation: z.enum(ApplicationMethodAllocation).nullable(),
            type: z.enum(ApplicationMethodType),
            value: z.union([z.number(), z.string()]),
        }),
        campaign: z
            .object({
                starts_at: z.coerce.date().nullable(),
                ends_at: z.coerce.date().nullable(),
            })
            .nullish(),
    }),
);

type StoredMethod = z.infer<
    typeof StoredPromotions
>[number]['application_method'];

export function kindOf({ allocation, type }: StoredMethod): DiscountKind {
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

export async function findCode(
    scope: MedusaContainer,
    typedCode: string,
): Promise<string> {
    const code = typedCode.trim();
    const { data } = await scope
        .resolve(ContainerRegistrationKeys.QUERY)
        .graph({
            entity: 'promotion',
            fields: ['code'],
            filters: { code: { $ilike: code.replace(/[%\\_]/g, '\\$&') } },
        });
    const [found] = CodesFound.parse(data);
    return found?.code ?? throwProblem(ProblemCode.CouponUnknown, { code });
}

async function readCoupons(
    scope: MedusaContainer,
    codes: readonly string[],
): Promise<Map<string, Coupon>> {
    const { data } = await scope
        .resolve(ContainerRegistrationKeys.QUERY)
        .graph({
            entity: 'promotion',
            fields: [
                'id',
                'code',
                'application_method.allocation',
                'application_method.type',
                'application_method.value',
                'campaign.starts_at',
                'campaign.ends_at',
            ],
            filters: { code: [...codes], status: PromotionStatus.ACTIVE },
        });
    const promotions = StoredPromotions.parse(data);
    const rules = await scope
        .resolve<CouponsService>(COUPONS_MODULE)
        .listCouponRules({ promotion_id: promotions.map(({ id }) => id) });
    return new Map(
        promotions.flatMap(
            ({ application_method: method, campaign, code, id }) => {
                const rule = rules.find(
                    ({ promotion_id }) => promotion_id === id,
                );
                return rule === undefined
                    ? []
                    : [
                          [
                              code,
                              {
                                  allowedEmails: readAllowedEmails(
                                      rule.allowed_emails,
                                  ),
                                  code,
                                  endsAt: campaign?.ends_at ?? null,
                                  kind: kindOf(method),
                                  promotionId: id,
                                  rule,
                                  startsAt: campaign?.starts_at ?? null,
                                  value: toCents(method.value),
                              },
                          ] as const,
                      ];
            },
        ),
    );
}

export async function codeThatStandsAlone(
    scope: MedusaContainer,
    codes: readonly string[],
): Promise<string | null> {
    if (codes.length === 0) {
        return null;
    }
    const coupons = await readCoupons(scope, codes);
    return (
        codes.find((code) => coupons.get(code)?.rule.stands_alone) ?? null
    );
}

function isNamed(
    { categoryIds, dishId }: CouponLine,
    dishes: readonly string[],
    categories: readonly string[],
): boolean {
    return (
        dishes.includes(dishId) ||
        categoryIds.some((categoryId) => categories.includes(categoryId))
    );
}

function isChosen(line: CouponLine, { rule }: Coupon): boolean {
    const { only_categories: categories, only_dishes: dishes } = rule;
    return (
        (dishes.length === 0 && categories.length === 0) ||
        isNamed(line, dishes, categories)
    );
}

function isExcluded(line: CouponLine, { rule }: Coupon): boolean {
    return isNamed(line, rule.not_dishes, rule.not_categories);
}

function isRefusedOffer(line: CouponLine, { rule }: Coupon): boolean {
    return rule.not_with_offers && line.isOffer;
}

function countingLines(
    coupon: Coupon,
    lines: readonly CouponLine[],
): CouponLine[] {
    return lines.filter(
        (line) =>
            isChosen(line, coupon) &&
            !isExcluded(line, coupon) &&
            !isRefusedOffer(line, coupon),
    );
}

function hasEachList(
    { rule }: Coupon,
    lines: readonly CouponLine[],
): boolean {
    const { only_categories: categories, only_dishes: dishes } = rule;
    return (
        (dishes.length === 0 ||
            lines.some((line) => isNamed(line, dishes, []))) &&
        (categories.length === 0 ||
            lines.some((line) => isNamed(line, [], categories)))
    );
}

function checkDishes(
    coupon: Coupon,
    lines: readonly CouponLine[],
): ShopProblem | null {
    const values = { code: coupon.code };
    const chosen = lines.filter((line) => isChosen(line, coupon));
    if (chosen.length === 0 || !hasEachList(coupon, lines)) {
        return { code: ProblemCode.CouponNotForThese, values };
    }
    if (coupon.kind === DiscountKind.Fixed) {
        if (lines.some((line) => isRefusedOffer(line, coupon))) {
            return { code: ProblemCode.CouponNotOnOffer, values };
        }
        return lines.some((line) => isExcluded(line, coupon))
            ? { code: ProblemCode.CouponNotForAll, values }
            : null;
    }
    if (countingLines(coupon, lines).length > 0) {
        const { only_categories: categories } = coupon.rule;
        const ofCategories = lines.filter((line) =>
            isNamed(line, [], categories),
        );
        return categories.length > 0 &&
            ofCategories.every((line) => isRefusedOffer(line, coupon))
            ? { code: ProblemCode.CouponNotOnOffer, values }
            : null;
    }
    const isOnlyOffers = chosen.some(
        (line) => !isExcluded(line, coupon) && isRefusedOffer(line, coupon),
    );
    return {
        code: isOnlyOffers
            ? ProblemCode.CouponNotOnOffer
            : ProblemCode.CouponNotForThese,
        values,
    };
}

function matches(address: string, entry: string): boolean {
    const pattern = entry
        .split('*')
        .map((part) => RegExp.escape(part))
        .join('.*');
    return new RegExp(`^${pattern}$`, 's').test(address);
}

function checkAddress(
    { allowedEmails, code }: Coupon,
    { addresses, emailKeys }: CouponSituation,
): ShopProblem | null {
    if (allowedEmails.length === 0) {
        return null;
    }
    if (addresses.length === 0) {
        return {
            code: ProblemCode.CouponEmail,
            values: { code, address: CouponAddress.Missing },
        };
    }
    const isAllowed = allowedEmails.some(
        (entry) =>
            emailKeys.includes(entry) ||
            addresses.some((address) => matches(address, entry)),
    );
    return isAllowed
        ? null
        : {
              code: ProblemCode.CouponEmail,
              values: { code, address: CouponAddress.Other },
          };
}

function isReached(limit: number | null, count: number): boolean {
    return limit !== null && count >= limit;
}

export function checkCoupon(
    coupon: Coupon,
    situation: CouponSituation,
): ShopProblem | null {
    const { code, endsAt, rule, startsAt } = coupon;
    const { hasPaidBefore, lines, now, others, use } = situation;
    if (startsAt !== null && startsAt > now) {
        return {
            code: ProblemCode.CouponExpired,
            values: { code, moment: CouponMoment.Before },
        };
    }
    if (endsAt !== null && endsAt <= now) {
        return {
            code: ProblemCode.CouponExpired,
            values: { code, moment: CouponMoment.After },
        };
    }
    const goodsCents = lines.reduce(
        (sum, line) => sum + priceOfPiece(line) * line.pieces,
        0,
    );
    if (rule.minimum_cents !== null && goodsCents < rule.minimum_cents) {
        return {
            code: ProblemCode.CouponMinimum,
            values: { code, amountCents: rule.minimum_cents },
        };
    }
    if (rule.maximum_cents !== null && goodsCents > rule.maximum_cents) {
        return {
            code: ProblemCode.CouponMaximum,
            values: { code, amountCents: rule.maximum_cents },
        };
    }
    if (
        isReached(rule.times_in_total, use.inTotal) ||
        isReached(rule.times_per_person, use.byPerson) ||
        (rule.welcome_offer && hasPaidBefore)
    ) {
        return { code: ProblemCode.CouponUsed, values: { code } };
    }
    const lonely =
        others.find((other) => other.rule.stands_alone) ??
        (rule.stands_alone && others.length > 0 ? coupon : undefined);
    if (lonely) {
        return {
            code: ProblemCode.CouponStandsAlone,
            values: { code: lonely.code },
        };
    }
    return checkDishes(coupon, lines) ?? checkAddress(coupon, situation);
}

export function discountOf(
    coupon: Coupon,
    lines: readonly CouponLine[],
): Discount {
    const { code, kind, rule, value } = coupon;
    if (kind === DiscountKind.Fixed) {
        return { code, kind, amountCents: value };
    }
    const counted = {
        code,
        lineIds: countingLines(coupon, lines).map(({ id }) => id),
        maximumPieces: rule.max_items,
    };
    return kind === DiscountKind.Percent
        ? { ...counted, kind, percentHundredths: value }
        : { ...counted, kind, amountCents: value };
}

export function staysOnCart({ problem }: CheckedCoupon): boolean {
    return (
        problem === null ||
        (problem.code === ProblemCode.CouponEmail &&
            problem.values.address === CouponAddress.Missing)
    );
}

function cleanAddresses({ customer, email }: ShopCart): string[] {
    return [
        ...new Set(
            [email, customer?.email].flatMap((address) => {
                const cleaned = Address.safeParse(address);
                return cleaned.success ? [cleaned.data] : [];
            }),
        ),
    ];
}

function personsOf(
    { customer, phone }: ShopCart,
    addresses: readonly string[],
): CouponPerson[] {
    const emails = addresses.length > 0 ? addresses : [null];
    return emails.map((email) => ({
        customerId: customer?.id ?? null,
        ...personKeys({ email, phone }),
    }));
}

async function readUse(
    scope: MedusaContainer,
    { promotionId, rule }: Coupon,
    persons: readonly CouponPerson[],
    cartId: string,
): Promise<CouponCounts> {
    if (rule.times_in_total === null && rule.times_per_person === null) {
        return { byPerson: 0, inTotal: 0 };
    }
    const service = scope.resolve<CouponsService>(COUPONS_MODULE);
    const counts = await Promise.all(
        persons.map((person) => service.countUse(promotionId, person, cartId)),
    );
    return {
        byPerson: Math.max(...counts.map(({ byPerson }) => byPerson)),
        inTotal: Math.max(...counts.map(({ inTotal }) => inTotal)),
    };
}

async function readPaidBefore(
    scope: MedusaContainer,
    { rule }: Coupon,
    persons: readonly CouponPerson[],
): Promise<boolean> {
    if (!rule.welcome_offer) {
        return false;
    }
    const answers = await Promise.all(
        persons.map(({ customerId, emailKey, phoneKey }) =>
            paidBefore(scope, {
                customerId,
                emailKey: emailKey ?? null,
                phoneKey: phoneKey ?? null,
                exceptOrderId: null,
            }),
        ),
    );
    return answers.includes(true);
}

function inOrderOfAdding(
    codes: readonly string[],
    discountOrder: readonly string[],
): string[] {
    return [
        ...discountOrder.filter((code) => codes.includes(code)),
        ...codes.filter((code) => !discountOrder.includes(code)),
    ];
}

export async function checkCoupons(
    scope: MedusaContainer,
    cart: ShopCart,
    codes: readonly string[],
): Promise<CheckedCoupon[]> {
    if (codes.length === 0) {
        return [];
    }
    const coupons = await readCoupons(scope, codes);
    const addresses = cleanAddresses(cart);
    const persons = personsOf(cart, addresses);
    const now = new Date();
    const accepted: Coupon[] = [];
    const answers: CheckedCoupon[] = [];

    for (const code of inOrderOfAdding(
        [...new Set(codes)],
        cart.notes.discountOrder,
    )) {
        const coupon = coupons.get(code);
        if (coupon === undefined) {
            answers.push({
                code,
                discount: null,
                problem: { code: ProblemCode.CouponUnknown, values: { code } },
                promotionId: null,
            });
            continue;
        }
        const [use, hasPaidBefore] = await Promise.all([
            readUse(scope, coupon, persons, cart.id),
            readPaidBefore(scope, coupon, persons),
        ]);
        const problem = checkCoupon(coupon, {
            addresses,
            emailKeys: persons.flatMap(({ emailKey }) =>
                emailKey ? [emailKey] : [],
            ),
            hasPaidBefore,
            lines: cart.lines,
            now,
            others: accepted,
            use,
        });
        const checked: CheckedCoupon = {
            code,
            discount:
                problem === null ? discountOf(coupon, cart.lines) : null,
            problem,
            promotionId: coupon.promotionId,
        };
        if (staysOnCart(checked)) {
            accepted.push(coupon);
        }
        answers.push(checked);
    }
    return answers;
}
