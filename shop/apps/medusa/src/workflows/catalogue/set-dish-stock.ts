import type { MedusaContainer } from '@medusajs/framework/types';
import {
    createStep,
    createWorkflow,
    StepResponse,
    transform,
    when,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';
import type { StaffPerson } from '@minomarkt/shared/shapes/staff';
import { VersionSubject } from '@minomarkt/shared/values/catalogue';
import {
    ActionResult,
    StaffAction,
} from '@minomarkt/shared/values/staff-actions';
import { z } from 'zod';

import { withCatalogueLock } from '~/lib/locks';
import { logAction } from '../access/log-action.ts';
import { readDishVariantId, requireSubject } from './dish-variant.ts';
import { requireSameVersion } from './read-version.ts';
import { withChange } from './save-dish.ts';
import { ReadVersion } from './schemas.ts';
import { asStaff, type CatalogueAct, staffIdOf } from './staff-work.ts';
import {
    countedStock,
    readVariantStock,
    writeVariantStock,
} from './variant-stock.ts';
import {
    type DishPlan,
    ensureDishDetails,
    planDish,
    writeDish,
} from './write-dish.ts';
import { readDishContent, writeVersion } from './write-version.ts';

const HIGHEST_NUMBER = 1_000_000;

export const DishStockBody = z.strictObject({
    allow_backorder: z.boolean().optional(),
    low_stock_at: z
        .int()
        .nonnegative()
        .max(HIGHEST_NUMBER)
        .nullable()
        .optional(),
    number: z
        .int()
        .nonnegative()
        .max(HIGHEST_NUMBER)
        .nullable()
        .optional(),
    one_per_order: z.boolean().optional(),
    seen_number: z.int().nullable().optional(),
    version: ReadVersion,
});
export type DishStockBody = z.infer<typeof DishStockBody>;

export interface SetDishStockInput extends CatalogueAct {
    readonly productId: string;
    readonly stock: DishStockBody;
}

export interface DishStock {
    readonly free: number | null;
    readonly held: number;
    readonly number: number | null;
}

export interface SavedDishStock extends DishStock {
    readonly fields: readonly string[];
    readonly isPreorderWithoutStock: boolean;
}

export async function readDishStock(
    scope: MedusaContainer,
    variantId: string,
): Promise<DishStock> {
    const stored = (await readVariantStock(scope, [variantId])).get(variantId);
    const held = stored?.held ?? 0;
    const number = countedStock(stored);
    return { free: number === null ? null : number - held, held, number };
}

const planDishStock = createStep(
    'plan-dish-stock',
    async (
        { actor, productId, stock }: SetDishStockInput,
        { container },
    ) => {
        const {
            allow_backorder,
            low_stock_at,
            number,
            one_per_order,
            seen_number = null,
        } = stock;
        await requireSubject(container, productId, VersionSubject.Dish);
        await requireSameVersion(container, productId, stock.version);
        const [before, variantId] = await Promise.all([
            readDishContent(container, productId),
            readDishVariantId(container, productId),
        ]);
        const known = await readDishStock(container, variantId);
        const plan: DishPlan = await planDish(
            container,
            productId,
            before,
            withChange(
                before,
                {
                    ...(allow_backorder !== undefined && { allow_backorder }),
                    details: {
                        ...(low_stock_at !== undefined && { low_stock_at }),
                        ...(one_per_order !== undefined && { one_per_order }),
                    },
                },
                staffIdOf(actor),
            ),
        );
        return new StepResponse({
            newNumber: number === undefined ? known.number : number,
            oldNumber: known.number,
            plan,
            variantId,
            wishes:
                number === undefined
                    ? []
                    : [
                          {
                              name: before.title,
                              seen: seen_number,
                              stock: number,
                              variantId,
                          },
                      ],
        });
    },
);

const readSavedStock = createStep(
    'read-saved-stock',
    async (
        { plan, variantId }: { plan: DishPlan; variantId: string },
        { container },
    ) => {
        const stock = await readDishStock(container, variantId);
        const saved: SavedDishStock = {
            ...stock,
            fields: plan.fields,
            isPreorderWithoutStock:
                plan.details.preorder_day !== null && stock.number === null,
        };
        return new StepResponse(saved);
    },
);

export const setDishStock = createWorkflow(
    'set-dish-stock',
    (input: SetDishStockInput) =>
        withCatalogueLock(() => {
            ensureDishDetails({ productId: input.productId });
            const planned = planDishStock(input);
            writeDish(planned.plan);
            writeVariantStock({ wishes: planned.wishes });
            const saved = readSavedStock({
                plan: planned.plan,
                variantId: planned.variantId,
            });
            when(
                'dish-stock-changed',
                { planned },
                ({ planned: { newNumber, oldNumber, plan } }) =>
                    newNumber !== oldNumber || plan.fields.length > 0,
            ).then(() => {
                writeVersion(
                    transform({ input }, (data) => ({
                        person: staffIdOf(data.input.actor),
                        productIds: [data.input.productId],
                    })),
                );
                logAction(
                    transform({ input, planned }, (data) => ({
                        action: StaffAction.DishStock,
                        channel: data.input.channel,
                        details: {
                            newNumber: data.planned.newNumber,
                            oldNumber: data.planned.oldNumber,
                            variantId: data.planned.variantId,
                        },
                        key: data.input.key,
                        person: data.input.actor,
                        result: ActionResult.Done,
                        subject: data.input.productId,
                    })),
                );
            });
            return new WorkflowResponse(saved);
        }),
);

export function startSettingDishStock(
    scope: MedusaContainer,
    person: StaffPerson,
    productId: string,
    stock: DishStockBody,
): Promise<SavedDishStock> {
    return asStaff(
        scope,
        person,
        { action: StaffAction.DishStock, subject: productId },
        async (act) => {
            const { result } = await setDishStock(scope).run({
                input: { ...act, productId, stock },
            });
            return result;
        },
    );
}
