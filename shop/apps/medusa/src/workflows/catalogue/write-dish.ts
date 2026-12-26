import type { MedusaContainer } from '@medusajs/framework/types';
import { Modules } from '@medusajs/framework/utils';
import type { WorkflowData } from '@medusajs/framework/workflows-sdk';
import {
    createStep,
    StepResponse,
    transform,
    when,
} from '@medusajs/framework/workflows-sdk';
import {
    createRemoteLinkStep,
    createTaxRateRulesStep,
    deleteTaxRateRulesStep,
    dismissRemoteLinkStep,
    updateProductVariantsWorkflow,
} from '@medusajs/medusa/core-flows';
import { toEuros } from '@minomarkt/money';
import type { VatClass } from '@minomarkt/shared/values/order';

import { DISH_MODULE } from '../../modules/dish/index.ts';
import type { DishService } from '../../modules/dish/service.ts';
import { readDishVariantId } from './dish-variant.ts';
import { requireDetails, requirePublishableDish } from './may-publish.ts';
import {
    planProduct,
    type ProductPlan,
    publishMoment,
    refuseField,
    writeProduct,
} from './product-fields.ts';
import { changedFields } from './read-version.ts';
import type { DishVersion } from './write-version.ts';

const CURRENCY = 'eur';

type DishDetailsContent = NonNullable<DishVersion['details']>;

interface VariantUpdate {
    readonly allow_backorder: boolean;
    readonly id: string;
    readonly prices?: { amount: number; currency_code: string }[];
    readonly sku: string | null;
}

interface TermLink {
    readonly [Modules.PRODUCT]: { product_id: string };
    readonly [DISH_MODULE]: { dish_term_id: string };
}

export interface DishPlan {
    readonly addedTerms: TermLink[];
    readonly details: DishDetailsContent;
    readonly fields: readonly string[];
    readonly oldVatRules: string[];
    readonly product: ProductPlan;
    readonly removedTerms: TermLink[];
    readonly variant: VariantUpdate | null;
    readonly vatRules: {
        reference: string;
        reference_id: string;
        tax_rate_id: string;
    }[];
}

export const ensureDishDetails = createStep(
    'ensure-dish-details',
    async ({ productId }: { productId: string }, { container }) => {
        const dishes = container.resolve<DishService>(DISH_MODULE);
        const [known] = await dishes.listDishDetails({
            product_id: productId,
        });
        if (known) {
            return new StepResponse(null, null);
        }
        const made = await dishes.createDishDetails({ product_id: productId });
        return new StepResponse(null, made.id);
    },
    async (madeId, { container }) => {
        if (madeId) {
            await container
                .resolve<DishService>(DISH_MODULE)
                .deleteDishDetails(madeId);
        }
    },
);

function detailsOf({ details }: DishVersion): DishDetailsContent {
    if (!details) {
        throw new Error('A dish is saved without its details.');
    }
    return details;
}

export function checkPreorder(
    {
        order_until,
        preorder_day,
    }: Pick<DishDetailsContent, 'order_until' | 'preorder_day'>,
    allowBackorder: boolean,
): void {
    if (preorder_day !== null && order_until === null) {
        requireDetails(['details.order_until']);
    }
    if (preorder_day === null && order_until !== null) {
        requireDetails(['details.preorder_day']);
    }
    if (preorder_day !== null && allowBackorder) {
        refuseField('allow_backorder');
    }
}

export async function requireFreeNumber(
    scope: MedusaContainer,
    variantId: string,
    sku: string,
): Promise<void> {
    const [other] = await scope
        .resolve(Modules.PRODUCT)
        .listProductVariants(
            { id: { $ne: variantId }, sku },
            { select: ['id'], take: 1 },
        );
    if (other) {
        refuseField('product_number');
    }
}

async function planVariant(
    scope: MedusaContainer,
    productId: string,
    before: DishVersion,
    after: DishVersion,
): Promise<VariantUpdate | null> {
    const hasNewNumber = after.product_number !== before.product_number;
    const hasNewPrice = after.price_cents !== before.price_cents;
    if (
        !hasNewNumber &&
        !hasNewPrice &&
        after.allow_backorder === before.allow_backorder
    ) {
        return null;
    }
    const id = await readDishVariantId(scope, productId);
    if (hasNewNumber && after.product_number !== null) {
        await requireFreeNumber(scope, id, after.product_number);
    }
    return {
        allow_backorder: after.allow_backorder,
        id,
        sku: after.product_number,
        ...(hasNewPrice
            ? {
                  prices:
                      after.price_cents === null
                          ? []
                          : [
                                {
                                    amount: Number(toEuros(after.price_cents)),
                                    currency_code: CURRENCY,
                                },
                            ],
              }
            : {}),
    };
}

async function planVat(
    scope: MedusaContainer,
    productId: string,
    before: VatClass | null,
    after: VatClass | null,
): Promise<Pick<DishPlan, 'oldVatRules' | 'vatRules'>> {
    if (before === after) {
        return { oldVatRules: [], vatRules: [] };
    }
    const taxes = scope.resolve(Modules.TAX);
    const [rules, rates] = await Promise.all([
        taxes.listTaxRateRules({
            reference: 'product',
            reference_id: productId,
        }),
        after === null ? [] : taxes.listTaxRates({ code: after }),
    ]);
    const [rate] = rates;
    if (after !== null && !rate) {
        throw new Error(`The shop has no VAT rate "${after}".`);
    }
    return {
        oldVatRules: rules.map(({ id }) => id),
        vatRules: rate
            ? [
                  {
                      reference: 'product',
                      reference_id: productId,
                      tax_rate_id: rate.id,
                  },
              ]
            : [],
    };
}

function termLink(productId: string, termId: string): TermLink {
    return {
        [Modules.PRODUCT]: { product_id: productId },
        [DISH_MODULE]: { dish_term_id: termId },
    };
}

export async function planDish(
    scope: MedusaContainer,
    productId: string,
    before: DishVersion,
    wanted: DishVersion,
): Promise<DishPlan> {
    const wantedDetails = detailsOf(wanted);
    const details = {
        ...wantedDetails,
        publish_at: publishMoment(wanted.status, wantedDetails.publish_at),
    };
    const after = {
        ...wanted,
        category_ids: wanted.category_ids.toSorted(),
        details,
        tag_ids: wanted.tag_ids.toSorted(),
        term_ids: wanted.term_ids.toSorted(),
    };
    checkPreorder(details, after.allow_backorder);
    requirePublishableDish(before, after);
    const {
        category_ids,
        description,
        handle,
        photos,
        status,
        subtitle,
        tag_ids,
        title,
        weight,
    } = after;
    const product = await planProduct(scope, productId, before, {
        category_ids,
        description,
        handle,
        photos,
        status,
        subtitle,
        tag_ids,
        title,
        weight,
    });
    return {
        ...(await planVat(
            scope,
            productId,
            before.vat_class,
            after.vat_class,
        )),
        addedTerms: after.term_ids
            .filter((id) => !before.term_ids.includes(id))
            .map((id) => termLink(productId, id)),
        details,
        fields: changedFields(before, after),
        product,
        removedTerms: before.term_ids
            .filter((id) => !after.term_ids.includes(id))
            .map((id) => termLink(productId, id)),
        variant: await planVariant(scope, productId, before, after),
    };
}

function toDate(moment: string | null): Date | null {
    return moment === null ? null : new Date(moment);
}

const writeDishDetails = createStep(
    'write-dish-details',
    async (
        {
            details,
            productId,
        }: { details: DishDetailsContent; productId: string },
        { container },
    ) => {
        const dishes = container.resolve<DishService>(DISH_MODULE);
        const [stored] = await dishes.listDishDetails({
            product_id: productId,
        });
        if (!stored) {
            throw new Error('The details of this dish are gone.');
        }
        const { created_at, deleted_at, updated_at, ...previous } = stored;
        await dishes.updateDishDetails({
            ...details,
            allergens_checked_at: toDate(details.allergens_checked_at),
            id: stored.id,
            order_until: toDate(details.order_until),
            publish_at: toDate(details.publish_at),
        });
        return new StepResponse(null, previous);
    },
    async (previous, { container }) => {
        if (previous) {
            await container
                .resolve<DishService>(DISH_MODULE)
                .updateDishDetails(previous);
        }
    },
);

export function writeDish(plan: WorkflowData<DishPlan>): void {
    writeProduct(plan.product);
    when('variant-changed', { plan }, (data) => data.plan.variant !== null).then(
        () => {
            updateProductVariantsWorkflow.runAsStep({
                input: transform({ plan }, (data) => ({
                    product_variants: data.plan.variant
                        ? [data.plan.variant]
                        : [],
                })),
            });
        },
    );
    deleteTaxRateRulesStep(plan.oldVatRules);
    when('vat-chosen', { plan }, (data) => data.plan.vatRules.length > 0).then(
        () => {
            createTaxRateRulesStep(plan.vatRules);
        },
    );
    dismissRemoteLinkStep(plan.removedTerms);
    createRemoteLinkStep(plan.addedTerms);
    writeDishDetails({
        details: plan.details,
        productId: plan.product.productId,
    });
}
