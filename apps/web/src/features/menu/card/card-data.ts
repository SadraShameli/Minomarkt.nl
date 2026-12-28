import type { Placed } from '@minomarkt/shared/placed';
import type { Id } from '@minomarkt/shared/shapes/basics';
import type { Category, Dish, Menu } from '@minomarkt/shared/shapes/catalogue';
import type { Choice, ChoiceGroup } from '@minomarkt/shared/shapes/choices';
import {
    CategoryKind,
    CategoryPlace,
    DishAvailability,
    type DishLabel,
    TermKind,
} from '@minomarkt/shared/values/catalogue';
import type { Locale } from '@minomarkt/shared/values/locale';

import { PanelTone } from '~/components/page/panels';
import { canBeOrdered } from '~/features/menu/availability-badge';
import { priceNow } from '~/features/menu/dish-price';
import { nameList } from '~/lib/name-list';

export interface ChosenCategory {
    readonly categoryId: Id;
    readonly columnGroupId: Id | null;
    readonly dishIds: readonly Id[];
    readonly extraGroupIds: readonly Id[];
}

export interface MenuCardSettings {
    readonly categories: readonly ChosenCategory[] | null;
    readonly showsAllergens: boolean;
    readonly showsIngredients: boolean;
}

export const CategoryLayout = {
    OneColumn: 'one-column',
    SizeColumns: 'size-columns',
    TwoColumns: 'two-columns',
} as const;

export type CategoryLayout =
    (typeof CategoryLayout)[keyof typeof CategoryLayout];

export interface CardSize {
    readonly choiceId: Id;
    readonly label: string;
    readonly priceCents: number;
}

export interface CardExtra {
    readonly name: string;
    readonly priceCents: number;
}

export interface CardFact {
    readonly isPaid: boolean;
    readonly options: readonly CardExtra[];
    readonly title: string;
}

export interface CardDish extends Placed {
    readonly allergens: string | null;
    readonly extras: readonly CardExtra[];
    readonly id: Id;
    readonly isInStock: boolean;
    readonly isOrderable: boolean;
    readonly labels: readonly DishLabel[];
    readonly name: string;
    readonly priceCents: number | null;
    readonly sizes: readonly CardSize[];
    readonly text: string;
    readonly wasCents: number | null;
}

export interface CardCategory extends Placed {
    readonly anchor: string;
    readonly details: string;
    readonly dishes: readonly CardDish[];
    readonly facts: readonly CardFact[];
    readonly id: Id;
    readonly isDrinks: boolean;
    readonly layout: CategoryLayout;
    readonly name: string;
    readonly summary: string;
}

export interface CardPanel {
    readonly categories: readonly CardCategory[];
    readonly tone: PanelTone;
}

interface GroupedExtra extends CardExtra {
    readonly group: string;
}

type DishWithExtras = Omit<CardDish, 'extras'> & {
    readonly extras: readonly GroupedExtra[];
};

const ANCHOR_START = 'menu-';
const SENTENCE_END = /(?<=[.!?؟])\s+/u;
const LONGEST_COLUMN = 8;

const RHYTHM: readonly (readonly [PanelTone, number])[] = [
    [PanelTone.Sand, 1],
    [PanelTone.White, 2],
    [PanelTone.Dark, 4],
    [PanelTone.Light, 2],
    [PanelTone.Terra, 2],
    [PanelTone.Sand, 1],
    [PanelTone.White, 1],
    [PanelTone.Dark, 1],
    [PanelTone.Light, 3],
];

function availableChoices({ choices }: ChoiceGroup): Choice[] {
    return choices.filter(({ available, label }) => available && label !== '');
}

function groupsById({ dishes }: Menu): ReadonlyMap<Id, ChoiceGroup> {
    return new Map(
        dishes.flatMap(({ choiceGroups }) =>
            choiceGroups.map((group) => [group.id, group] as const),
        ),
    );
}

function sizeGroupOf(
    { choiceGroups }: Dish,
    column: ChoiceGroup | null,
): ChoiceGroup | undefined {
    if (column === null) {
        return choiceGroups.find(({ isSize }) => isSize);
    }
    return (
        choiceGroups.find(({ id }) => id === column.id) ??
        choiceGroups.find(({ isSize, title }) =>
            column.isSize ? isSize : title === column.title,
        )
    );
}

function sizesOf(
    group: ChoiceGroup | undefined,
    priceCents: number | null,
): CardSize[] {
    return group === undefined || priceCents === null
        ? []
        : availableChoices(group).map((choice) => ({
              choiceId: choice.id,
              label: choice.label,
              priceCents: priceCents + choice.priceCents,
          }));
}

function extrasOf(
    { choiceGroups }: Dish,
    sizes: ChoiceGroup | undefined,
): GroupedExtra[] {
    return choiceGroups
        .filter((group) => group.required && group !== sizes)
        .flatMap((group) =>
            availableChoices(group)
                .filter(({ priceCents }) => priceCents > 0)
                .map(({ label, priceCents }) => ({
                    group: group.title,
                    name: label,
                    priceCents,
                })),
        );
}

function allergenNames({ terms }: Dish, locale: Locale): string {
    return nameList(
        terms
            .filter(({ kind }) => kind === TermKind.Allergen)
            .map(({ name }) => name),
        locale,
    );
}

function allergensOf(
    dish: Dish,
    { showsAllergens }: MenuCardSettings,
    locale: Locale,
): string | null {
    return showsAllergens ? allergenNames(dish, locale) || null : null;
}

function textOf(dish: Dish, { showsIngredients }: MenuCardSettings): string {
    return dish.textIsIngredients && !showsIngredients ? '' : dish.text;
}

function toDish(
    dish: Dish,
    column: ChoiceGroup | null,
    settings: MenuCardSettings,
    locale: Locale,
): DishWithExtras {
    const priceCents = priceNow(dish);
    const sizeGroup = sizeGroupOf(dish, column);
    return {
        address: dish.address,
        localAddress: dish.localAddress,
        allergens: allergensOf(dish, settings, locale),
        extras: extrasOf(dish, sizeGroup),
        id: dish.id,
        isInStock: dish.availability !== DishAvailability.SoldOut,
        isOrderable: canBeOrdered(dish),
        labels: dish.labels,
        name: dish.name,
        priceCents,
        sizes: sizesOf(sizeGroup, priceCents),
        text: textOf(dish, settings),
        wasCents: dish.offer?.wasCents ?? null,
    };
}

function isSameExtra(one: GroupedExtra, other: GroupedExtra): boolean {
    return (
        one.group === other.group &&
        one.name === other.name &&
        one.priceCents === other.priceCents
    );
}

function sharedExtra(
    group: string,
    name: string,
    dishes: readonly DishWithExtras[],
): GroupedExtra {
    const extra = dishes[0]?.extras.find(
        (own) => own.group === group && own.name === name,
    );
    return extra !== undefined &&
        dishes.every(({ extras }) =>
            extras.some((own) => isSameExtra(own, extra)),
        )
        ? extra
        : { group, name, priceCents: 0 };
}

function layoutOf(dishes: readonly DishWithExtras[]): CategoryLayout {
    const labelsOf = ({ sizes }: DishWithExtras): string =>
        JSON.stringify(sizes.map(({ label }) => label));
    const [first] = dishes;
    if (
        first !== undefined &&
        first.sizes.length > 1 &&
        dishes.every((dish) => labelsOf(dish) === labelsOf(first))
    ) {
        return CategoryLayout.SizeColumns;
    }
    return dishes.length > LONGEST_COLUMN
        ? CategoryLayout.TwoColumns
        : CategoryLayout.OneColumn;
}

function toCategory(
    category: Category,
    dishes: readonly DishWithExtras[],
    extraGroups: readonly ChoiceGroup[],
): CardCategory {
    const [summary = '', ...details] = category.text.trim().split(SENTENCE_END);
    const facts = extraGroups.map((group) => ({
        options: availableChoices(group).map(({ label }) =>
            sharedExtra(group.title, label, dishes),
        ),
        title: group.title,
    }));
    const told = facts.flatMap(({ options }) => options);
    const withoutGroup = ({ name, priceCents }: GroupedExtra): CardExtra => ({
        name,
        priceCents,
    });
    return {
        address: category.address,
        localAddress: category.localAddress,
        anchor: `${ANCHOR_START}${category.address}`,
        details: details.join(' '),
        dishes: dishes.map((dish) => ({
            ...dish,
            extras: dish.extras
                .filter((extra) =>
                    told.every((one) => !isSameExtra(one, extra)),
                )
                .map(withoutGroup),
        })),
        facts: facts
            .filter(({ options }) => options.length > 0)
            .map(({ options, title }) => ({
                isPaid: options.some(({ priceCents }) => priceCents > 0),
                options: options.map(withoutGroup),
                title,
            })),
        id: category.id,
        isDrinks: category.kind === CategoryKind.Drinks,
        layout: layoutOf(dishes),
        name: category.name,
        summary,
    };
}

function inChosenOrder<Item extends { readonly id: Id }>(
    items: readonly Item[],
    chosenIds: readonly Id[],
): Item[] {
    return [
        ...[...new Set(chosenIds)].flatMap((chosenId) =>
            items.filter(({ id }) => id === chosenId),
        ),
        ...items.filter(({ id }) => !chosenIds.includes(id)),
    ];
}

export function cardCategories(
    menu: Menu,
    settings: MenuCardSettings,
    locale: Locale,
): CardCategory[] {
    const groups = groupsById(menu);
    const groupsOf = (ids: readonly Id[]): ChoiceGroup[] =>
        ids.flatMap((id) => groups.get(id) ?? []);
    const chosenIds = (settings.categories ?? []).map(
        ({ categoryId }) => categoryId,
    );
    return inChosenOrder(menu.categories, chosenIds)
        .filter(
            ({ hiddenPlaces }) => !hiddenPlaces.includes(CategoryPlace.Menu),
        )
        .flatMap((category) => {
            const chosen = settings.categories?.find(
                ({ categoryId }) => categoryId === category.id,
            );
            const [column = null] = groupsOf(
                chosen?.columnGroupId ? [chosen.columnGroupId] : [],
            );
            const isWanted = ({ categoryIds, id }: Dish): boolean =>
                chosen !== undefined && chosen.dishIds.length > 0
                    ? chosen.dishIds.includes(id)
                    : categoryIds.includes(category.id);
            const dishes = inChosenOrder(menu.dishes, chosen?.dishIds ?? [])
                .filter(
                    (dish) =>
                        isWanted(dish) &&
                        !dish.hiddenFromList &&
                        dish.preorder === null,
                )
                .map((dish) => toDish(dish, column, settings, locale));
            return dishes.length === 0
                ? []
                : [
                      toCategory(
                          category,
                          dishes,
                          groupsOf(chosen?.extraGroupIds ?? []),
                      ),
                  ];
        });
}

export function cardPanels(categories: readonly CardCategory[]): CardPanel[] {
    const panels: CardPanel[] = [];
    let start = 0;
    while (start < categories.length) {
        const [tone, size] = RHYTHM[panels.length % RHYTHM.length] ?? [
            PanelTone.White,
            1,
        ];
        const end = start + size;
        const isLast = end >= categories.length;
        panels.push({
            categories: categories.slice(start, end),
            tone: isLast && tone === PanelTone.Terra ? PanelTone.White : tone,
        });
        start = end;
    }
    return panels;
}
