import type { MedusaContainer } from '@medusajs/framework/types';
import { Modules } from '@medusajs/framework/utils';

import { CHOICES_MODULE } from '../../modules/choices/index.ts';
import type { ChoicesService } from '../../modules/choices/service.ts';
import { DISH_MODULE } from '../../modules/dish/index.ts';
import type { DishService } from '../../modules/dish/service.ts';
import type { DishVersion } from './write-version.ts';

export const GoneKind = {
    Category: 'category',
    Choice: 'choice',
    ChoiceGroup: 'choice_group',
    Dish: 'dish',
    Photo: 'photo',
    Tag: 'tag',
    Term: 'term',
} as const;

export type GoneKind = (typeof GoneKind)[keyof typeof GoneKind];

export interface GonePart {
    readonly id: string;
    readonly kind: GoneKind;
    readonly name: string | null;
}

interface FoundRow {
    readonly deleted_at?: Date | string | null;
    readonly id: string;
    readonly name: string;
}

const WITH_DELETED = { withDeleted: true } as const;

function goneOf(
    kind: GoneKind,
    ids: readonly string[],
    rows: readonly FoundRow[],
): GonePart[] {
    return [...new Set(ids)].flatMap((id) => {
        const row = rows.find((one) => one.id === id);
        return row && !row.deleted_at
            ? []
            : [{ id, kind, name: row?.name ?? null }];
    });
}

export async function findGoneDishes(
    scope: MedusaContainer,
    ids: readonly string[],
): Promise<GonePart[]> {
    const rows = await scope
        .resolve(Modules.PRODUCT)
        .listProducts({ id: [...ids] }, { ...WITH_DELETED, take: null });
    return goneOf(
        GoneKind.Dish,
        ids,
        rows.map((row) => ({ ...row, name: row.title })),
    );
}

export async function findGoneOfDish(
    scope: MedusaContainer,
    dish: DishVersion,
): Promise<GonePart[]> {
    const products = scope.resolve(Modules.PRODUCT);
    const choices = scope.resolve<ChoicesService>(CHOICES_MODULE);
    const groupIds = dish.choice_groups.map(({ group_id }) => group_id);
    const choiceIds = dish.choices.map(({ choice_id }) => choice_id);
    const [categories, tags, terms, groups, ownChoices, extras] =
        await Promise.all([
            products.listProductCategories(
                { id: dish.category_ids },
                { ...WITH_DELETED, take: null },
            ),
            products.listProductTags(
                { id: dish.tag_ids },
                { ...WITH_DELETED, take: null },
            ),
            scope
                .resolve<DishService>(DISH_MODULE)
                .listDishTerms({ id: dish.term_ids }, WITH_DELETED),
            choices.listChoiceGroups({ id: groupIds }, WITH_DELETED),
            choices.listChoices({ id: choiceIds }, WITH_DELETED),
            findGoneDishes(scope, dish.details?.extras ?? []),
        ]);
    return [
        ...goneOf(GoneKind.Category, dish.category_ids, categories),
        ...goneOf(
            GoneKind.Tag,
            dish.tag_ids,
            tags.map((row) => ({ ...row, name: row.value })),
        ),
        ...goneOf(GoneKind.Term, dish.term_ids, terms),
        ...goneOf(
            GoneKind.ChoiceGroup,
            groupIds,
            groups.map((row) => ({ ...row, name: row.staff_name })),
        ),
        ...goneOf(
            GoneKind.Choice,
            choiceIds,
            ownChoices.map((row) => ({ ...row, name: row.label })),
        ),
        ...extras,
    ];
}

export function withoutGone(
    dish: DishVersion,
    gone: readonly GonePart[],
): DishVersion {
    const isLeft = (kind: GoneKind) => (id: string) =>
        !gone.some((part) => part.kind === kind && part.id === id);
    return {
        ...dish,
        category_ids: dish.category_ids.filter(isLeft(GoneKind.Category)),
        choice_groups: dish.choice_groups.filter(({ group_id }) =>
            isLeft(GoneKind.ChoiceGroup)(group_id),
        ),
        choices: dish.choices.filter(({ choice_id }) =>
            isLeft(GoneKind.Choice)(choice_id),
        ),
        details: dish.details && {
            ...dish.details,
            ...(gone.some(({ kind }) => kind === GoneKind.Term)
                ? { allergens_checked_at: null, allergens_checked_by: null }
                : {}),
            extras: dish.details.extras.filter(isLeft(GoneKind.Dish)),
        },
        tag_ids: dish.tag_ids.filter(isLeft(GoneKind.Tag)),
        term_ids: dish.term_ids.filter(isLeft(GoneKind.Term)),
    };
}
