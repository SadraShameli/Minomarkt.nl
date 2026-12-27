import type { Id } from '@minomarkt/shared/shapes/basics';

import { word } from '~/features/menu-designs/words';

import type { Business } from './business';
import type { Fact, KnownGroup } from './fact';
import type { MenuCategory, MenuData } from './menu-data';
import { type MenuItem, optionValues } from './menu-item';

const MOST_NAMES = 3;
const NOBODY: ReadonlySet<Id> = new Set();

export interface MenuIndex {
    readonly business: Business;
    readonly categories: readonly MenuCategory[];
    readonly categoriesById: (categoryIds: readonly Id[]) => MenuCategory[];
    readonly facts: (
        categoryIds: readonly Id[],
        groups: readonly KnownGroup[],
    ) => Fact[];
    readonly firstName: (categoryIds: readonly Id[]) => string;
    readonly firstWithImage: (
        categoryIds: readonly Id[],
        excluded?: ReadonlySet<Id>,
    ) => MenuItem | null;
    readonly items: (
        categoryIds: readonly Id[],
        excluded?: ReadonlySet<Id>,
    ) => MenuItem[];
    readonly itemsById: (itemIds: readonly Id[]) => MenuItem[];
    readonly photoBelow: (
        categoryIds: readonly Id[],
        excluded?: ReadonlySet<Id>,
    ) => MenuItem | null;
    readonly title: (categoryIds: readonly Id[]) => string;
    readonly titleOr: (typed: string, categoryIds: readonly Id[]) => string;
}

function comparable(name: string): string {
    return name.replaceAll('’', "'").toLocaleLowerCase('nl');
}

function sharedKind(names: readonly string[]): string | null {
    const [kind = ''] = names
        .map((name) => name.split(' ').at(-1) ?? '')
        .toSorted((one, other) => one.length - other.length);
    return names.length > 1 &&
        names.every((name) => comparable(name).endsWith(comparable(kind)))
        ? kind.charAt(0).toLocaleUpperCase('nl') + kind.slice(1)
        : null;
}

function titleOf(names: readonly string[]): string {
    const kind = sharedKind(names);
    if (kind !== null) {
        return kind;
    }
    const shown =
        names.length > MOST_NAMES
            ? [...names.slice(0, MOST_NAMES - 1), word('and_more')]
            : names;
    return [shown.slice(0, -1).join(', '), ...shown.slice(-1)]
        .filter((part) => part !== '')
        .join(' & ');
}

export function indexMenu({
    business,
    categories,
    items: allItems,
}: MenuData): MenuIndex {
    const itemOf = new Map(allItems.map((item) => [item.id, item]));
    const categoryOf = new Map(
        categories.map((category) => [category.id, category]),
    );

    const itemsById = (itemIds: readonly Id[]): MenuItem[] =>
        itemIds.flatMap((id) => itemOf.get(id) ?? []);

    const categoriesById = (categoryIds: readonly Id[]): MenuCategory[] =>
        categoryIds.flatMap((id) => categoryOf.get(id) ?? []);

    const namesOf = (categoryIds: readonly Id[]): string[] =>
        categoriesById(categoryIds).map(({ name }) => name);

    const items = (
        categoryIds: readonly Id[],
        excluded: ReadonlySet<Id> = NOBODY,
    ): MenuItem[] => {
        const itemIds = new Set(
            categoriesById(categoryIds).flatMap((category) => category.itemIds),
        );
        return itemsById([...itemIds].filter((id) => !excluded.has(id)));
    };

    const firstWithImage = (
        categoryIds: readonly Id[],
        excluded: ReadonlySet<Id> = NOBODY,
    ): MenuItem | null =>
        items(categoryIds, excluded).find(({ image }) => image !== null) ??
        null;

    return {
        business,
        categories,
        categoriesById,
        facts: (categoryIds, groups) => {
            const shown = items(categoryIds);
            return groups
                .map((group) => ({
                    label: group,
                    values: optionValues(shown, group),
                }))
                .filter(({ values }) => values.length > 0);
        },
        firstName: (categoryIds) => namesOf(categoryIds)[0] ?? '',
        firstWithImage,
        items,
        itemsById,
        photoBelow: (categoryIds, excluded) => {
            const lowest = categoriesById(categoryIds).at(-1);
            return lowest ? firstWithImage([lowest.id], excluded) : null;
        },
        title: (categoryIds) => titleOf(namesOf(categoryIds)),
        titleOr: (typed, categoryIds) => {
            const names = namesOf(categoryIds);
            const namesOneOfMore =
                names.length > 1 &&
                names.map(comparable).includes(comparable(typed));
            return typed === '' || namesOneOfMore ? titleOf(names) : typed;
        },
    };
}
