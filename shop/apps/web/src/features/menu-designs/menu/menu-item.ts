import { priceOfPiece, toEuros } from '@minomarkt/money';
import type { Cents, Id } from '@minomarkt/shared/shapes/basics';
import type { Dish, Photo } from '@minomarkt/shared/shapes/catalogue';
import type { ChoiceGroup } from '@minomarkt/shared/shapes/choices';
import { type DishLabel, TermKind } from '@minomarkt/shared/values/catalogue';
import { DepositMode } from '@minomarkt/shared/values/order';

import { type FactValue, KnownGroup } from './fact';

const CENTS_IN_EURO = 100;
const LIST_SEPARATOR = ', ';
const NUMBER_BEFORE_WORD = /(\d)\s+/g;
const FIXED_SPACE = '\u00A0';

const wholeEuros = new Intl.NumberFormat('nl-NL');
const eurosWithCents = new Intl.NumberFormat('nl-NL', {
    maximumFractionDigits: 2,
    minimumFractionDigits: 2,
});
const eitherOf = new Intl.ListFormat('nl', { type: 'disjunction' });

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
    readonly allergensChecked: boolean;
    readonly description: string;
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

function priceText(cents: Cents): string {
    return `€${eurosWithCents.format(Number(toEuros(cents)))}`;
}

function surchargeText(cents: Cents): string {
    if (cents === 0) {
        return '';
    }
    return cents % CENTS_IN_EURO === 0
        ? `€${wholeEuros.format(cents / CENTS_IN_EURO)}`
        : priceText(cents);
}

function depositText(cents: Cents, mode: DepositMode): string {
    if (cents === 0 || mode === DepositMode.Off) {
        return '';
    }
    return mode === DepositMode.Included
        ? `incl. ${priceText(cents)} statiegeld`
        : `+ ${priceText(cents)} statiegeld`;
}

function namesOf({ terms }: Dish, kind: TermKind): string[] {
    return terms.filter((term) => term.kind === kind).map(({ name }) => name);
}

function isKnownGroup(title: string): title is KnownGroup {
    return Object.values<string>(KnownGroup).includes(title);
}

function optionsOf({ choices }: ChoiceGroup, dishCents: Cents): MenuOption[] {
    return choices
        .filter(({ available }) => available)
        .map(({ label, priceCents }) => ({
            label,
            price: priceText(
                priceOfPiece({ choices: [{ priceCents }], dishCents }),
            ),
            surcharge: surchargeText(priceCents),
        }));
}

function descriptionOf(dish: Dish): string {
    const ingredients = namesOf(dish, TermKind.Ingredient);
    const title = dish.name.toLocaleLowerCase('nl');
    const repeatsTitle = ingredients.every((name) =>
        title.includes(name.toLocaleLowerCase('nl')),
    );
    return repeatsTitle ? '' : ingredients.join(LIST_SEPARATOR);
}

export function toMenuItem(dish: Dish, depositMode: DepositMode): MenuItem {
    const { offer } = dish;
    const nowCents = offer?.priceCents ?? dish.priceCents;
    const wasCents = offer?.wasCents ?? null;
    return {
        allergens: namesOf(dish, TermKind.Allergen).join(LIST_SEPARATOR),
        allergensChecked: dish.allergensChecked,
        description: descriptionOf(dish),
        id: dish.id,
        image: dish.photo,
        labels: dish.labels,
        options:
            nowCents === null
                ? {}
                : Object.fromEntries(
                      dish.choiceGroups
                          .filter(({ title }) => isKnownGroup(title))
                          .map((group) => [
                              group.title,
                              optionsOf(group, nowCents),
                          ]),
                  ),
        price: {
            deposit: depositText(dish.depositCents, depositMode),
            now: nowCents === null ? '' : priceText(nowCents),
            was: wasCents === null ? '' : priceText(wasCents),
        },
        title: dish.name.replaceAll(NUMBER_BEFORE_WORD, `$1${FIXED_SPACE}`),
    };
}

export function optionsIn(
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

export function optionValues(
    items: readonly MenuItem[],
    group: KnownGroup,
): FactValue[] {
    const lists = items.map((item) => optionsIn(item, group));
    const shown = lists.find((options) => options.length > 0) ?? [];
    return shown.map(({ label }) => ({
        label,
        surcharge: eitherOf.format(
            new Set(
                lists
                    .flat()
                    .filter((option) => option.label === label)
                    .map(({ surcharge }) => surcharge)
                    .filter((surcharge) => surcharge !== ''),
            ),
        ),
    }));
}
