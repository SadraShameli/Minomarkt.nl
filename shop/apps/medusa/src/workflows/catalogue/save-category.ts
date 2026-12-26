import { isDeepStrictEqual } from 'node:util';

import type { MedusaContainer } from '@medusajs/framework/types';
import { Modules } from '@medusajs/framework/utils';
import {
    createStep,
    createWorkflow,
    StepResponse,
    transform,
    when,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';
import type { StaffPerson } from '@minomarkt/shared/shapes/staff';
import {
    ActionResult,
    StaffAction,
} from '@minomarkt/shared/values/staff-actions';
import { z } from 'zod';

import { withCatalogueLock } from '../../lib/locks.ts';
import { logAction } from '../access/log-action.ts';
import { dishesLinkedTo } from './affected-dishes.ts';
import { mergedMetadata } from './category-metadata.ts';
import { readStoredCategory } from './read/read-category.ts';
import { CategoryInput } from './schemas.ts';
import {
    asStaff,
    type CatalogueAct,
    CatalogueWork,
} from './staff-work.ts';
import { requireSameState } from './state-of.ts';
import { readSubjects, sendDishChanged } from './subjects.ts';

export const SaveCategoryBody = z.strictObject({
    category: CategoryInput,
    state: z.string().min(1),
});
export type SaveCategoryBody = z.infer<typeof SaveCategoryBody>;

export interface SaveCategoryInput extends CatalogueAct, SaveCategoryBody {
    readonly categoryId: string;
}

export interface SavedCategory {
    readonly fields: readonly string[];
}

function changedFields(before: CategoryInput, after: CategoryInput): string[] {
    return Object.entries(after)
        .filter(
            ([field, value]) =>
                !isDeepStrictEqual(before[field as keyof CategoryInput], value),
        )
        .map(([field]) => field);
}

const writeCategory = createStep(
    'write-category',
    async (
        { category, categoryId, state }: SaveCategoryInput,
        { container },
    ) => {
        const { fields, id, metadata, name } = await readStoredCategory(
            container,
            categoryId,
        );
        requireSameState(fields, state);
        const { photo, ...plain } = category;
        await container.resolve(Modules.PRODUCT).updateProductCategories(id, {
            metadata: mergedMetadata(metadata, {
                ...plain,
                home_name_of: plain.home_name === null ? null : name,
                photo_address: photo?.address ?? null,
                photo_id: photo?.photo_id ?? null,
            }),
        });
        return new StepResponse(
            { fields: changedFields(fields, category) },
            { id, metadata },
        );
    },
    async (before, { container }) => {
        if (before) {
            await container
                .resolve(Modules.PRODUCT)
                .updateProductCategories(before.id, {
                    metadata: before.metadata ?? {},
                });
        }
    },
);

export const tellCategoryChanged = createStep(
    'tell-category-changed',
    async (
        { categoryId }: { categoryId: string },
        { container, eventGroupId },
    ) => {
        const dishIds = await dishesLinkedTo(
            container,
            'product_category',
            categoryId,
        );
        await sendDishChanged(
            container,
            await readSubjects(container, dishIds),
            eventGroupId,
            [categoryId],
        );
        return new StepResponse(null);
    },
);

export const saveCategory = createWorkflow(
    'save-category',
    (input: SaveCategoryInput) =>
        withCatalogueLock(() => {
            const saved = writeCategory(input);
            when(
                'category-changed',
                { saved },
                (data) => data.saved.fields.length > 0,
            ).then(() => {
                tellCategoryChanged({ categoryId: input.categoryId });
                logAction(
                    transform({ input, saved }, (data) => ({
                        action: StaffAction.CatalogueEdit,
                        channel: data.input.channel,
                        details: {
                            fields: [...data.saved.fields],
                            work: CatalogueWork.SaveCategory,
                        },
                        key: data.input.key,
                        person: data.input.actor,
                        result: ActionResult.Done,
                        subject: data.input.categoryId,
                    })),
                );
            });
            return new WorkflowResponse(saved);
        }),
);

export function startSavingCategory(
    scope: MedusaContainer,
    person: StaffPerson,
    categoryId: string,
    body: SaveCategoryBody,
): Promise<SavedCategory> {
    return asStaff(
        scope,
        person,
        { action: StaffAction.CatalogueEdit, subject: categoryId },
        async (act) => {
            const { result } = await saveCategory(scope).run({
                input: { ...act, ...body, categoryId },
            });
            return result;
        },
    );
}
