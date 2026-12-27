import { isDeepStrictEqual } from 'node:util';

import type { MedusaContainer } from '@medusajs/framework/types';
import { Modules } from '@medusajs/framework/utils';
import {
    createStep,
    createWorkflow,
    StepResponse,
    when,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';

import { withCatalogueLock } from '~/lib/locks';

import { mergedMetadata } from './category-metadata.ts';
import {
    findStoredCategory,
    hasNewName,
    type StoredCategory,
} from './read/read-category.ts';
import { tellCategoryChanged } from './save-category.ts';

export interface KeepCategoryInput {
    readonly categoryId: string;
    readonly isNew: boolean;
}

interface KeptCategory {
    readonly isChanged: boolean;
}

interface UndoKeeping {
    readonly categoryId: string;
    readonly update: {
        readonly metadata: Record<string, unknown>;
        readonly rank?: number;
    } | null;
}

export function keptMetadata({
    metadata,
    name,
}: Pick<StoredCategory, 'metadata' | 'name'>): Record<string, unknown> {
    return mergedMetadata(
        metadata,
        hasNewName(metadata, name)
            ? { home_name: null, home_name_of: null }
            : { home_name_of: metadata?.home_name ? name : null },
    );
}

async function placeAtEnd(
    scope: MedusaContainer,
    categoryId: string,
): Promise<number | null> {
    const products = scope.resolve(Modules.PRODUCT);
    const [category] = await products.listProductCategories(
        { id: categoryId },
        { select: ['id', 'parent_category_id', 'rank'], take: 1 },
    );
    const parentId = category?.parent_category_id;
    if (!parentId || category.rank !== 0) {
        return null;
    }
    const children = await products.listProductCategories(
        { parent_category_id: parentId },
        {
            order: { created_at: 'DESC' },
            select: ['created_at', 'id'],
            take: null,
        },
    );
    const [newest, second] = children;
    const isAdded =
        newest?.id === categoryId &&
        second !== undefined &&
        new Date(second.created_at) < new Date(newest.created_at);
    return isAdded ? children.length - 1 : null;
}

const keepUp = createStep(
    'keep-up-category',
    async ({ categoryId, isNew }: KeepCategoryInput, { container }) => {
        const stored = await findStoredCategory(container, categoryId);
        const metadata = stored && keptMetadata(stored);
        const rank = isNew ? await placeAtEnd(container, categoryId) : null;
        if (
            stored === null ||
            metadata === null ||
            (rank === null &&
                isDeepStrictEqual(metadata, stored.metadata ?? {}))
        ) {
            return new StepResponse<KeptCategory, UndoKeeping>(
                { isChanged: false },
                { categoryId, update: null },
            );
        }
        await container
            .resolve(Modules.PRODUCT)
            .updateProductCategories(categoryId, {
                metadata,
                ...(rank === null ? {} : { rank }),
            });
        return new StepResponse<KeptCategory, UndoKeeping>(
            {
                isChanged:
                    rank !== null || hasNewName(stored.metadata, stored.name),
            },
            {
                categoryId,
                update: {
                    metadata: stored.metadata ?? {},
                    ...(rank === null ? {} : { rank: 0 }),
                },
            },
        );
    },
    async (before, { container }) => {
        if (before?.update) {
            await container
                .resolve(Modules.PRODUCT)
                .updateProductCategories(before.categoryId, before.update);
        }
    },
);

export const keepCategory = createWorkflow(
    'keep-category',
    (input: KeepCategoryInput) =>
        withCatalogueLock(() => {
            const kept = keepUp(input);
            when('category-kept', { kept }, (data) => data.kept.isChanged).then(
                () => {
                    tellCategoryChanged({ categoryId: input.categoryId });
                },
            );
            return new WorkflowResponse(kept);
        }),
);
