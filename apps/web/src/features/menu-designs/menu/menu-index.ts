import type { Id } from '@minomarkt/shared/shapes/basics';
import { Locale } from '@minomarkt/shared/values/locale';

import type { Business } from './business';
import type { Fact, KnownGroup } from './fact';
import type { MenuCategory, MenuData } from './menu-data';
import { groupTitle, type MenuItem, optionValues } from './menu-item';
import type { MenuWords } from './menu-words';

const MOST_NAMES = 3;
const KIND_IS_LAST: ReadonlySet<Locale> = new Set([
    Locale.Dutch,
    Locale.English,
    Locale.German,
    Locale.Turkish,
]);
const NOBODY: ReadonlySet<Id> = new Set();

type IndexWords = Pick<MenuWords, 'locale' | 'sheets'>;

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

function comparable(name: string, locale: Locale): string {
    return name.replaceAll('’', "'").toLocaleLowerCase(locale);
}

function sharedKind(names: readonly string[], locale: Locale): string | null {
    const [kind = ''] = names
        .map((name) => name.split(' ').at(-1) ?? '')
        .toSorted((one, other) => one.length - other.length);
    return KIND_IS_LAST.has(locale) &&
        names.length > 1 &&
        names.every((name) =>
            comparable(name, locale).endsWith(comparable(kind, locale)),
        )
        ? kind.charAt(0).toLocaleUpperCase(locale) + kind.slice(1)
        : null;
}

function titleOf(
    names: readonly string[],
    { locale, sheets }: IndexWords,
): string {
    const kind = sharedKind(names, locale);
    if (kind !== null) {
        return kind;
    }
    const [first = '', second, third] = names;
    if (second === undefined) {
        return first;
    }
    if (third === undefined) {
        return sheets('titles.two', { first, last: second });
    }
    const last = names.length > MOST_NAMES ? sheets('titles.more') : third;
    return sheets('titles.three', { first, last, second });
}

export function indexMenu(
    { business, categories, items: allItems }: MenuData,
    words: IndexWords,
): MenuIndex {
    const { locale } = words;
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
                    label: groupTitle(shown, group),
                    values: optionValues(shown, group, locale),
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
        title: (categoryIds) => titleOf(namesOf(categoryIds), words),
        titleOr: (typed, categoryIds) => {
            const names = namesOf(categoryIds);
            const namesOneOfMore =
                names.length > 1 &&
                names.some(
                    (name) =>
                        comparable(name, locale) === comparable(typed, locale),
                );
            return typed === '' || namesOneOfMore
                ? titleOf(names, words)
                : typed;
        },
    };
}
