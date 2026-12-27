import type { MedusaContainer } from '@medusajs/framework/types';
import { Modules } from '@medusajs/framework/utils';
import { ProblemCode } from '@minomarkt/shared/problems';
import {
    CategoryKind,
    CategoryPlace,
} from '@minomarkt/shared/values/catalogue';
import { z } from 'zod';

import { throwProblem } from '~/lib/problem';
import { textOrNull } from '~/lib/text-or-null';

import type { CategoryInput } from '../schemas.ts';
import { stateOf } from '../state-of.ts';

const text = z
    .string()
    .nullish()
    .transform((value) => textOrNull(value));

const StoredFields = z.object({
    hidden_places: z
        .array(z.enum(CategoryPlace))
        .nullish()
        .transform((places) => places ?? []),
    home_name: text,
    home_name_of: text,
    home_position: z.int().nullable().default(null),
    kind: z.enum(CategoryKind).nullable().default(null),
    photo_address: text,
    photo_id: z.coerce
        .string()
        .nullish()
        .transform((id) => textOrNull(id)),
    search_description: text,
    search_title: text,
});

export interface StoredCategory {
    readonly fields: CategoryInput;
    readonly id: string;
    readonly metadata: Readonly<Record<string, unknown>> | null;
    readonly name: string;
}

export interface CategoryForOwner {
    readonly category: CategoryInput;
    readonly state: string;
}

export function hasNewName(
    metadata: StoredCategory['metadata'],
    name: string,
): boolean {
    const { home_name_of } = StoredFields.parse(metadata ?? {});
    return home_name_of !== null && home_name_of !== name;
}

export function fieldsOfCategory(
    metadata: StoredCategory['metadata'],
    name: string,
): CategoryInput {
    const {
        photo_address: address,
        photo_id,
        ...stored
    } = StoredFields.parse(metadata ?? {});
    return {
        hidden_places: stored.hidden_places,
        home_name: hasNewName(metadata, name) ? null : stored.home_name,
        home_position: stored.home_position,
        kind: stored.kind,
        photo:
            address === null || photo_id === null
                ? null
                : { address, photo_id },
        search_description: stored.search_description,
        search_title: stored.search_title,
    };
}

export async function findStoredCategory(
    scope: MedusaContainer,
    categoryId: string,
): Promise<StoredCategory | null> {
    const [row] = await scope
        .resolve(Modules.PRODUCT)
        .listProductCategories(
            { id: categoryId },
            { select: ['id', 'metadata', 'name'], take: 1 },
        );
    if (!row) {
        return null;
    }
    const metadata = row.metadata ?? null;
    return {
        fields: fieldsOfCategory(metadata, row.name),
        id: row.id,
        metadata,
        name: row.name,
    };
}

export async function readStoredCategory(
    scope: MedusaContainer,
    categoryId: string,
): Promise<StoredCategory> {
    return (
        (await findStoredCategory(scope, categoryId)) ??
        throwProblem(ProblemCode.NotFound, {})
    );
}

export async function readCategory(
    scope: MedusaContainer,
    categoryId: string,
): Promise<CategoryForOwner> {
    const { fields } = await readStoredCategory(scope, categoryId);
    return { category: fields, state: stateOf(fields) };
}
