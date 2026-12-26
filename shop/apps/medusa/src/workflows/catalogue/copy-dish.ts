import type { MedusaContainer } from '@medusajs/framework/types';
import { ProductStatus } from '@medusajs/framework/utils';
import {
    createStep,
    createWorkflow,
    StepResponse,
    transform,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';
import type { StaffPerson } from '@minomarkt/shared/shapes/staff';
import { VersionSubject } from '@minomarkt/shared/values/catalogue';
import {
    ActionResult,
    StaffAction,
} from '@minomarkt/shared/values/staff-actions';

import { withCatalogueLock } from '../../lib/locks.ts';
import { logAction } from '../access/log-action.ts';
import { requireSubject } from './dish-variant.ts';
import { makeProduct } from './make-product.ts';
import {
    asStaff,
    type CatalogueAct,
    CatalogueWork,
    staffIdOf,
} from './staff-work.ts';
import {
    type DishPlan,
    ensureDishDetails,
    planDish,
    writeDish,
} from './write-dish.ts';
import {
    type DishChoiceRows,
    onlyOwnValues,
    readDishChoiceRows,
    writeDishChoices,
} from './write-dish-choices.ts';
import {
    type DishVersion,
    readDishContent,
    writeVersion,
} from './write-version.ts';

const COPY = 'kopie';

export interface CopyDishInput extends CatalogueAct {
    readonly productId: string;
}

export interface CopiedDish {
    readonly productId: string;
}

const readOriginal = createStep(
    'read-original-dish',
    async ({ productId }: { productId: string }, { container }) => {
        await requireSubject(container, productId, VersionSubject.Dish);
        const { handle, title } = await readDishContent(container, productId);
        return new StepResponse({
            handle: `${handle}-${COPY}`,
            title: `${title} (${COPY})`,
        });
    },
);

const planCopy = createStep(
    'plan-dish-copy',
    async (
        { copyId, productId }: { copyId: string; productId: string },
        { container },
    ) => {
        const [original, stored, before] = await Promise.all([
            readDishContent(container, productId),
            readDishChoiceRows(container, productId),
            readDishContent(container, copyId),
        ]);
        const choices = onlyOwnValues(
            stored.choices.map((row) => ({
                ...row,
                available: row.off_until === null ? row.available : null,
                off_by: null,
                off_until: null,
                variant_id: null,
            })),
        );
        const wanted: DishVersion = {
            ...original,
            details: original.details
                ? { ...original.details, publish_at: null }
                : before.details,
            handle: before.handle,
            product_number: null,
            status: ProductStatus.DRAFT,
            title: before.title,
        };
        const plan: DishPlan = await planDish(
            container,
            copyId,
            before,
            wanted,
        );
        const rows: DishChoiceRows = { choices, groups: stored.groups };
        return new StepResponse({ plan, rows });
    },
);

export const copyDish = createWorkflow('copy-dish', (input: CopyDishInput) =>
    withCatalogueLock(() => {
        const copyId = makeProduct(
            readOriginal({ productId: input.productId }),
        );
        ensureDishDetails({ productId: copyId });
        const { plan, rows } = planCopy({
            copyId,
            productId: input.productId,
        });
        writeDish(plan);
        writeDishChoices({ productId: copyId, rows });
        const madeIds = writeVersion(
            transform({ copyId, input }, (data) => ({
                person: staffIdOf(data.input.actor),
                productIds: [data.copyId],
            })),
        );
        logAction(
            transform({ copyId, input, madeIds }, (data) => ({
                action: StaffAction.CatalogueEdit,
                channel: data.input.channel,
                details: {
                    items: [data.input.productId],
                    versionId: data.madeIds[0],
                    work: CatalogueWork.CopyDish,
                },
                key: data.input.key,
                person: data.input.actor,
                result: ActionResult.Done,
                subject: data.copyId,
            })),
        );
        return new WorkflowResponse(
            transform(
                { copyId },
                (data): CopiedDish => ({ productId: data.copyId }),
            ),
        );
    }),
);

export function startCopyingDish(
    scope: MedusaContainer,
    person: StaffPerson,
    productId: string,
): Promise<CopiedDish> {
    return asStaff(
        scope,
        person,
        { action: StaffAction.CatalogueEdit, subject: productId },
        async (act) => {
            const { result } = await copyDish(scope).run({
                input: { ...act, productId },
            });
            return result;
        },
    );
}
