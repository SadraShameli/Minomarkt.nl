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

import { allInOrder } from '~/lib/do-each';
import { withCatalogueLock } from '~/lib/locks';

import { requireSubject } from './dish-variant';
import { makeProduct } from './make-product';
import {
    type CatalogueAct,
    CatalogueWork,
    logCatalogue,
    runAsStaff,
    staffIdOf,
} from './staff-work';
import { type DishPlan, planDish, writeDish } from './write-dish';
import {
    type DishChoiceRows,
    onlyOwnValues,
    readDishChoiceRows,
    writeDishChoices,
} from './write-dish-choices';
import {
    type DishContent,
    readDishContent,
    writeVersion,
} from './write-version';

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
        const [, { handle, title }] = await allInOrder([
            requireSubject(container, productId, VersionSubject.Dish),
            readDishContent(container, productId),
        ]);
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
        const wanted: DishContent = {
            ...original,
            details: { ...original.details, publish_at: null },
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
        logCatalogue(CatalogueWork.CopyDish, input, {
            items: [input.productId],
            subject: copyId,
            versionIds: madeIds,
        });
        return new WorkflowResponse(
            transform({ copyId }, (data): CopiedDish => ({
                productId: data.copyId,
            })),
        );
    }),
);

export function startCopyingDish(
    scope: MedusaContainer,
    person: StaffPerson,
    productId: string,
): Promise<CopiedDish> {
    return runAsStaff(scope, person, { subject: productId }, (act) =>
        copyDish(scope).run({
            input: { ...act, productId },
        }),
    );
}
