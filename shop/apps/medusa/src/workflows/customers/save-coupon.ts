import { randomUUID } from 'node:crypto';

import type {
    CreateApplicationMethodDTO,
    CreatePromotionDTO,
    InferTypeOf,
    MedusaContainer,
} from '@medusajs/framework/types';
import {
    ApplicationMethodAllocation,
    ApplicationMethodTargetType,
    ApplicationMethodType,
    generateEntityId,
    PromotionRuleOperator,
    PromotionStatus,
    PromotionType,
} from '@medusajs/framework/utils';
import {
    createStep,
    createWorkflow,
    StepResponse,
    transform,
    when,
    type WorkflowData,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';
import {
    createCampaignsWorkflow,
    createPromotionsWorkflow,
    deleteCampaignsWorkflow,
    deletePromotionsWorkflow,
    emitEventStep,
    updateCampaignsWorkflow,
    updatePromotionsWorkflow,
} from '@medusajs/medusa/core-flows';
import { DiscountKind, toEuros } from '@minomarkt/money';
import { addDays, momentOf } from '@minomarkt/shared/dates';
import { ShopEvent } from '@minomarkt/shared/events';
import type { Day, Moment } from '@minomarkt/shared/shapes/basics';
import type { CouponConditions } from '@minomarkt/shared/shapes/coupon';
import {
    ActionResult,
    SettingGroup,
    StaffAction,
} from '@minomarkt/shared/values/staff-actions';

import { COUPONS_MODULE } from '~/modules/coupons/index';
import type { CouponRule } from '~/modules/coupons/models/coupon-rule';
import type { CouponsService } from '~/modules/coupons/service';
import { actorOf } from '~/modules/staff/access/log';
import { encryptText } from '~/modules/system/settings/cipher';
import { logAction, type LogActionInput } from '../access/log-action.ts';
import { SHOP_COUPONS } from '../cart/check-coupon.ts';
import {
    changedCouponFields,
    type CouponChange,
    CouponWork,
    requirePossible,
} from './check-coupon-change.ts';
import type { CouponDiscount, CouponInput } from './coupon-input.ts';
import type { CouponRow } from './read/coupon-rows.ts';
import type { StaffAct } from './staff-act.ts';

const CURRENCY = 'eur';
const EVERY_PIECE = 1_000_000;
const PROMOTION_PREFIX = 'promo';

export interface SaveCouponInput extends StaffAct {
    readonly change: CouponChange;
    readonly key: string;
}

interface CampaignDates {
    readonly endsAt: Moment | null;
    readonly startsAt: Moment | null;
}

type RuleColumns = Omit<
    InferTypeOf<typeof CouponRule>,
    | 'created_at'
    | 'deleted_at'
    | 'id'
    | 'promotion_id'
    | 'updated_at'
    | `raw_${string}`
>;

interface NewCoupon {
    readonly dates: CampaignDates;
    readonly promotion: CreatePromotionDTO & { readonly id: string };
}

interface ChangedCoupon {
    readonly campaignId: string;
    readonly dates: CampaignDates;
    readonly promotion: {
        readonly application_method: CreateApplicationMethodDTO;
        readonly code: string;
        readonly id: string;
        readonly status?: PromotionStatus;
    };
}

interface PlannedCoupon {
    readonly changed: ChangedCoupon | null;
    readonly line: LogActionInput;
    readonly made: NewCoupon | null;
    readonly promotionId: string;
    readonly removed: { readonly campaignIds: string[] } | null;
    readonly rule: RuleColumns | null;
    readonly stopped: boolean;
    readonly tellsSite: boolean;
}

export interface SavedCoupon {
    readonly id: string;
}

function startOf(day: Day | null): Moment | null {
    return day === null ? null : momentOf(day, '00:00').toISOString();
}

function datesOf({ endsOn, startsOn }: CouponInput): CampaignDates {
    return {
        endsAt: startOf(endsOn === null ? null : addDays(endsOn, 1)),
        startsAt: startOf(startsOn),
    };
}

function toCampaign({ endsAt, startsAt }: CampaignDates) {
    return {
        ends_at: endsAt === null ? null : new Date(endsAt),
        starts_at: startsAt === null ? null : new Date(startsAt),
    };
}

function columnsOf(rule: RuleColumns): RuleColumns {
    return {
        allowed_emails: rule.allowed_emails,
        max_items: rule.max_items,
        maximum_cents: rule.maximum_cents,
        minimum_cents: rule.minimum_cents,
        not_categories: rule.not_categories,
        not_dishes: rule.not_dishes,
        not_with_offers: rule.not_with_offers,
        note: rule.note,
        only_categories: rule.only_categories,
        only_dishes: rule.only_dishes,
        stands_alone: rule.stands_alone,
        times_in_total: rule.times_in_total,
        times_per_person: rule.times_per_person,
        welcome_offer: rule.welcome_offer,
    };
}

export function methodOf(discount: CouponDiscount): CreateApplicationMethodDTO {
    const shared = {
        currency_code: CURRENCY,
        target_type: ApplicationMethodTargetType.ITEMS,
    };
    switch (discount.kind) {
        case DiscountKind.Percent:
            return {
                ...shared,
                allocation: ApplicationMethodAllocation.ACROSS,
                type: ApplicationMethodType.PERCENTAGE,
                value: Number(toEuros(discount.percentHundredths)),
            };
        case DiscountKind.Fixed:
            return {
                ...shared,
                allocation: ApplicationMethodAllocation.ACROSS,
                type: ApplicationMethodType.FIXED,
                value: Number(toEuros(discount.amountCents)),
            };
        case DiscountKind.PerProduct:
            return {
                ...shared,
                allocation: ApplicationMethodAllocation.EACH,
                max_quantity: EVERY_PIECE,
                type: ApplicationMethodType.FIXED,
                value: Number(toEuros(discount.amountCents)),
            };
    }
}

function encryptAddresses({ allowedEmails }: CouponConditions): string | null {
    return allowedEmails.length === 0
        ? null
        : encryptText([...new Set(allowedEmails)].join('\n'));
}

function ruleOf({ conditions, isWelcome, note }: CouponInput): RuleColumns {
    return {
        allowed_emails: encryptAddresses(conditions),
        max_items: conditions.maximumPieces,
        maximum_cents: conditions.maximumCents,
        minimum_cents: conditions.minimumCents,
        not_categories: conditions.notCategoryIds,
        not_dishes: conditions.notDishIds,
        not_with_offers: conditions.notWithOffers,
        note: note || null,
        only_categories: conditions.onlyCategoryIds,
        only_dishes: conditions.onlyDishIds,
        stands_alone: conditions.standsAlone,
        times_in_total: conditions.timesInTotal,
        times_per_person: conditions.timesPerPerson,
        welcome_offer: isWelcome,
    };
}

function madeOf(coupon: CouponInput, id: string): NewCoupon {
    return {
        dates: datesOf(coupon),
        promotion: {
            application_method: methodOf(coupon.discount),
            code: coupon.code,
            id,
            is_automatic: false,
            is_tax_inclusive: true,
            rules: [
                {
                    attribute: SHOP_COUPONS,
                    operator: PromotionRuleOperator.IN,
                    values: [id],
                },
            ],
            status: PromotionStatus.ACTIVE,
            type: PromotionType.STANDARD,
        },
    };
}

function requireCampaign({ campaignId, promotionId }: CouponRow): string {
    if (campaignId === null) {
        throw new Error(`Coupon ${promotionId} has no campaign.`);
    }
    return campaignId;
}

function savedLine(
    { channel, key, person }: SaveCouponInput,
    promotionId: string,
    coupon: CouponInput,
    before: CouponRow | null,
    isSwitchedOn: boolean,
): LogActionInput {
    const { code, conditions, discount } = coupon;
    const fields = before === null ? [] : changedCouponFields(before, coupon);
    return {
        action: StaffAction.CouponMake,
        channel,
        details: {
            changed: before === null || isSwitchedOn || fields.length > 0,
            code,
            ...(discount.kind === DiscountKind.Percent
                ? { percent: Number(toEuros(discount.percentHundredths)) }
                : { amountCents: discount.amountCents }),
            endsAt: datesOf(coupon).endsAt,
            fields: isSwitchedOn ? [...fields, 'isOn'] : fields,
            isNew: before === null,
            minimumCents: conditions.minimumCents,
            timesInTotal: conditions.timesInTotal,
        },
        key,
        person: actorOf(person),
        result: ActionResult.Done,
        subject: promotionId,
    };
}

function endedLine(
    { change, channel, key, person }: SaveCouponInput,
    { code, promotionId }: CouponRow,
): LogActionInput {
    const line = {
        channel,
        details: { code },
        key,
        person: actorOf(person),
        result: ActionResult.Done,
        subject: promotionId,
    };
    return change.work === CouponWork.Delete
        ? { ...line, action: StaffAction.CouponRemove }
        : { ...line, action: StaffAction.CouponStop };
}

function requireRow(row: CouponRow | null): CouponRow {
    if (row === null) {
        throw new Error('A change of a coupon needs a stored coupon.');
    }
    return row;
}

const planCouponStep = createStep(
    'plan-coupon',
    async (input: SaveCouponInput, { container }) => {
        const { change } = input;
        const before = await requirePossible(container, change);
        const nothing = {
            changed: null,
            made: null,
            removed: null,
            rule: null,
            stopped: false,
            tellsSite: false,
        };
        if (change.work === CouponWork.Make) {
            const id = generateEntityId('', PROMOTION_PREFIX);
            const plan: PlannedCoupon = {
                ...nothing,
                line: savedLine(input, id, change.coupon, null, false),
                made: madeOf(change.coupon, id),
                promotionId: id,
                rule: ruleOf(change.coupon),
            };
            return new StepResponse(plan);
        }
        const row = requireRow(before);
        const { promotionId } = row;
        if (change.work === CouponWork.Change) {
            const { coupon, switchOn } = change;
            const plan: PlannedCoupon = {
                ...nothing,
                changed: {
                    campaignId: requireCampaign(row),
                    dates: datesOf(coupon),
                    promotion: {
                        application_method: methodOf(coupon.discount),
                        code: coupon.code,
                        id: promotionId,
                        ...(switchOn && { status: PromotionStatus.ACTIVE }),
                    },
                },
                line: savedLine(
                    input,
                    promotionId,
                    coupon,
                    row,
                    switchOn && !row.isOn,
                ),
                promotionId,
                rule: ruleOf(coupon),
                tellsSite: row.isWelcome || coupon.isWelcome,
            };
            return new StepResponse(plan);
        }
        const isRemoved = change.work === CouponWork.Delete;
        const plan: PlannedCoupon = {
            ...nothing,
            line: endedLine(input, row),
            promotionId,
            removed: isRemoved
                ? {
                      campaignIds:
                          row.campaignId === null ? [] : [row.campaignId],
                  }
                : null,
            stopped: !isRemoved,
        };
        return new StepResponse(plan);
    },
);

interface SavedRule {
    readonly before: RuleColumns | null;
    readonly id: string;
}

const saveRuleStep = createStep(
    'save-coupon-rule',
    async (
        { promotionId, rule }: Pick<PlannedCoupon, 'promotionId' | 'rule'>,
        { container },
    ) => {
        const coupons = container.resolve<CouponsService>(COUPONS_MODULE);
        if (rule === null) {
            throw new Error('A saved coupon needs its rule.');
        }
        const [before] = await coupons.listCouponRules(
            { promotion_id: promotionId },
            { take: 1 },
        );
        if (before) {
            await coupons.updateCouponRules({ id: before.id, ...rule });
            return new StepResponse<string, SavedRule>(before.id, {
                before: columnsOf(before),
                id: before.id,
            });
        }
        const { id } = await coupons.createCouponRules({
            promotion_id: promotionId,
            ...rule,
        });
        return new StepResponse<string, SavedRule>(id, { before: null, id });
    },
    async (saved, { container }) => {
        if (!saved) {
            return;
        }
        const coupons = container.resolve<CouponsService>(COUPONS_MODULE);
        await (saved.before
            ? coupons.updateCouponRules({ id: saved.id, ...saved.before })
            : coupons.deleteCouponRules(saved.id));
    },
);

const removeRuleStep = createStep(
    'remove-coupon-rule',
    async (promotionId: string, { container }) => {
        const coupons = container.resolve<CouponsService>(COUPONS_MODULE);
        const rules = await coupons.listCouponRules({
            promotion_id: promotionId,
        });
        const ids = rules.map(({ id }) => id);
        await coupons.softDeleteCouponRules(ids);
        return new StepResponse(ids, ids);
    },
    async (ids, { container }) => {
        if (ids && ids.length > 0) {
            await container
                .resolve<CouponsService>(COUPONS_MODULE)
                .restoreCouponRules(ids);
        }
    },
);

const saveCoupon = createWorkflow(
    'save-coupon',
    (input: WorkflowData<SaveCouponInput>) => {
        const plan = planCouponStep(input);
        when('coupon-is-new', { plan }, (given) => given.plan.made !== null).then(
            () => {
                const campaigns = createCampaignsWorkflow.runAsStep({
                    input: transform({ plan }, (given) => ({
                        campaignsData: given.plan.made
                            ? [
                                  {
                                      ...toCampaign(given.plan.made.dates),
                                      campaign_identifier:
                                          given.plan.promotionId,
                                      name: given.plan.made.promotion.code,
                                  },
                              ]
                            : [],
                    })),
                });
                createPromotionsWorkflow.runAsStep({
                    input: transform({ campaigns, plan }, (given) => ({
                        promotionsData: given.plan.made
                            ? [
                                  {
                                      ...given.plan.made.promotion,
                                      campaign_id: given.campaigns[0]?.id,
                                  },
                              ]
                            : [],
                    })),
                });
            },
        );
        when(
            'coupon-changes',
            { plan },
            (given) => given.plan.changed !== null,
        ).then(() => {
            updateCampaignsWorkflow.runAsStep({
                input: transform({ plan }, (given) => ({
                    campaignsData: given.plan.changed
                        ? [
                              {
                                  ...toCampaign(given.plan.changed.dates),
                                  id: given.plan.changed.campaignId,
                              },
                          ]
                        : [],
                })),
            });
            updatePromotionsWorkflow
                .runAsStep({
                    input: transform({ plan }, (given) => ({
                        promotionsData: given.plan.changed
                            ? [given.plan.changed.promotion]
                            : [],
                    })),
                })
                .config({ name: 'change-promotion' });
        });
        when(
            'coupon-has-conditions',
            { plan },
            (given) => given.plan.rule !== null,
        ).then(() => {
            saveRuleStep(plan);
        });
        when('coupon-stops', { plan }, (given) => given.plan.stopped).then(
            () => {
                updatePromotionsWorkflow
                    .runAsStep({
                        input: transform({ plan }, (given) => ({
                            promotionsData: [
                                {
                                    id: given.plan.promotionId,
                                    status: PromotionStatus.INACTIVE,
                                },
                            ],
                        })),
                    })
                    .config({ name: 'stop-promotion' });
            },
        );
        when(
            'coupon-goes-away',
            { plan },
            (given) => given.plan.removed !== null,
        ).then(() => {
            removeRuleStep(plan.promotionId);
            deletePromotionsWorkflow.runAsStep({
                input: transform({ plan }, (given) => ({
                    ids: [given.plan.promotionId],
                })),
            });
            deleteCampaignsWorkflow.runAsStep({
                input: transform({ plan }, (given) => ({
                    ids: given.plan.removed?.campaignIds ?? [],
                })),
            });
        });
        when(
            'coupon-is-on-the-site',
            { plan },
            (given) => given.plan.tellsSite,
        ).then(() => {
            emitEventStep({
                eventName: ShopEvent.SettingsChanged,
                data: { fields: ['promotionId'], group: SettingGroup.Welcome },
            }).config({ name: 'tell-welcome-offer' });
        });
        logAction(plan.line);
        return new WorkflowResponse(
            transform({ plan }, (given): SavedCoupon => ({
                id: given.plan.promotionId,
            })),
        );
    },
);

export async function runSaveCoupon(
    scope: MedusaContainer,
    act: StaffAct,
    change: CouponChange,
): Promise<SavedCoupon> {
    const { result } = await saveCoupon(scope).run({
        input: { ...act, change, key: `coupon:${randomUUID()}` },
    });
    return result;
}
