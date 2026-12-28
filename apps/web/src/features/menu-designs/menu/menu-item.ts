import { lowestPrice, surchargeOf } from '@minomarkt/money';
import { AmountLook, amountText } from '@minomarkt/shared/amounts';
import { disjunctionText } from '@minomarkt/shared/format';
import type { Cents, Id } from '@minomarkt/shared/shapes/basics';
import type { Dish, Photo } from '@minomarkt/shared/shapes/catalogue';
import type { ChoiceGroup } from '@minomarkt/shared/shapes/choices';
import { type DishLabel, TermKind } from '@minomarkt/shared/values/catalogue';
import type { Locale } from '@minomarkt/shared/values/locale';
import { DepositMode } from '@minomarkt/shared/values/order';

import { nameList } from '~/lib/name-list';

import { type FactValue, KnownGroup, knownGroupOf } from './fact';
import type { MenuWords } from './menu-words';

const NUMBER_BEFORE_WORD = /(\d)\s+/g;
const FIXED_SPACE = '\u00A0';
const NOT_PLAIN = /[^a-z0-9]/g;

export interface MenuPrice {
    readonly deposit: string;
    readonly now: string;
    readonly was: string;
}

export interface MenuOption extends FactValue {
    readonly price: string;
}

export interface MenuItem {
    readonly allergens: string;
    readonly description: string;
    readonly groupTitles: Readonly<Partial<Record<KnownGroup, string>>>;
    readonly id: Id;
    readonly image: Photo | null;
    readonly labels: readonly DishLabel[];
    readonly options: Readonly<
        Partial<Record<KnownGroup, readonly MenuOption[]>>
    >;
    readonly price: MenuPrice;
    readonly title: string;
}

export interface SizeGroup {
    readonly columns: readonly string[];
    readonly items: readonly MenuItem[];
}

function surchargeText(cents: Cents, locale: Locale): string {
    return cents === 0
        ? ''
        : amountText(cents, { locale, look: AmountLook.Short });
}

function depositText(
    cents: Cents,
    mode: DepositMode,
    { common, locale }: MenuWords,
): string {
    if (cents === 0 || mode === DepositMode.Off) {
        return '';
    }
    const amount = amountText(cents, { locale });
    return mode === DepositMode.Included
        ? common('price.depositIncluded', { amount })
        : common('price.depositSeparate', { amount });
}

function namesOf({ terms }: Dish, kind: TermKind): string[] {
    return terms.filter((term) => term.kind === kind).map(({ name }) => name);
}

function optionsOf(
    group: ChoiceGroup,
    { choiceGroups }: Dish,
    lowestCents: Cents,
    locale: Locale,
): MenuOption[] {
    return group.choices
        .filter(({ available }) => available)
        .map((choice) => {
            const cents = surchargeOf(choice, group, choiceGroups);
            return {
                label: choice.label,
                price: amountText(lowestCents + cents, { locale }),
                surcharge: surchargeText(cents, locale),
            };
        });
}

function plainLetters(text: string): string {
    return text.normalize('NFKD').toLowerCase().replaceAll(NOT_PLAIN, '');
}

function descriptionOf(dish: Dish, locale: Locale): string {
    const title = plainLetters(dish.googleName ?? dish.name);
    const ingredients = dish.terms.filter(
        ({ kind }) => kind === TermKind.Ingredient,
    );
    const repeatsTitle = ingredients.every(({ address }) =>
        title.includes(plainLetters(address)),
    );
    return repeatsTitle
        ? ''
        : nameList(
              ingredients.map(({ name }) => name),
              locale,
          );
}

export function toMenuItem(
    dish: Dish,
    depositMode: DepositMode,
    words: MenuWords,
): MenuItem {
    const { offer } = dish;
    const { locale } = words;
    const groups = dish.choiceGroups.flatMap((group) => {
        const known = knownGroupOf(group);
        return known === null ? [] : [{ group, known }];
    });
    const nowCents = lowestPrice(dish);
    const wasCents = offer?.wasCents ?? null;
    return {
        allergens: nameList(namesOf(dish, TermKind.Allergen), locale),
        description: descriptionOf(dish, locale),
        groupTitles: Object.fromEntries(
            groups.map(({ group, known }) => [known, group.title]),
        ),
        id: dish.id,
        image: dish.photo,
        labels: dish.labels,
        options:
            nowCents === null
                ? {}
                : Object.fromEntries(
                      groups.map(({ group, known }) => [
                          known,
                          optionsOf(group, dish, nowCents, locale),
                      ]),
                  ),
        price: {
            deposit: depositText(dish.depositCents, depositMode, words),
            now: nowCents === null ? '' : amountText(nowCents, { locale }),
            was:
                wasCents === null
                    ? ''
                    : amountText(wasCents + dish.requiredCents, { locale }),
        },
        title: dish.name.replaceAll(
            NUMBER_BEFORE_WORD,
            (_, digit: string) => `${digit}${FIXED_SPACE}`,
        ),
    };
}

function optionsIn(
    { options }: MenuItem,
    group: KnownGroup,
): readonly MenuOption[] {
    return options[group] ?? [];
}

export function sizesOf(item: MenuItem): readonly MenuOption[] {
    return optionsIn(item, KnownGroup.Size);
}

export function dearerSides(item: MenuItem): MenuOption[] {
    return optionsIn(item, KnownGroup.Side).filter(
        ({ surcharge }) => surcharge !== '',
    );
}

export function priceForSize(item: MenuItem, size: string): string {
    return sizesOf(item).find(({ label }) => label === size)?.price ?? '';
}

export function longestOf(labels: readonly string[]): number {
    return Math.max(1, ...labels.map(({ length }) => length));
}

export function sizeColumns(items: readonly MenuItem[]): string[] {
    return [
        ...new Set(
            items.flatMap((item) => sizesOf(item).map(({ label }) => label)),
        ),
    ];
}

export function sizeGroups(items: readonly MenuItem[]): SizeGroup[] {
    const groups = new Map<string, MenuItem[]>();
    for (const item of items) {
        const key = sizeColumns([item]).join('|');
        groups.set(key, [...(groups.get(key) ?? []), item]);
    }
    return [...groups.values()].map((grouped) => ({
        columns: sizeColumns(grouped),
        items: grouped,
    }));
}

export function groupTitle(
    items: readonly MenuItem[],
    group: KnownGroup,
): string {
    return (
        items.map(({ groupTitles }) => groupTitles[group]).find(Boolean) ?? ''
    );
}

export function optionLabels(
    items: readonly MenuItem[],
    group: KnownGroup,
): string[] {
    const shown = items
        .map((item) => optionsIn(item, group))
        .find((options) => options.length > 0);
    return (shown ?? []).map(({ label }) => label);
}

export function optionValues(
    items: readonly MenuItem[],
    group: KnownGroup,
    locale: Locale,
): FactValue[] {
    const lists = items.map((item) => optionsIn(item, group));
    return optionLabels(items, group).map((label) => ({
        label,
        surcharge: disjunctionText(
            new Set(
                lists
                    .flat()
                    .filter((option) => option.label === label)
                    .map(({ surcharge }) => surcharge)
                    .filter((surcharge) => surcharge !== ''),
            ),
            locale,
        ),
    }));
}
