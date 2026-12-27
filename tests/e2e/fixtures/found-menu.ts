import type {
    Category,
    Dish,
    Menu,
    Package,
    PackageItem,
} from '@minomarkt/shared/shapes/catalogue';
import type { ChoiceGroup, Term } from '@minomarkt/shared/shapes/choices';
import {
    ChoiceKind,
    DishAvailability,
    PriceRule,
    TermKind,
} from '@minomarkt/shared/values/catalogue';
import { Role } from '@minomarkt/shared/values/people';
import { type APIRequestContext, expect } from '@playwright/test';

import { makePerson, signInByCall } from '../access/own-staff.ts';
import { CatalogueMaker, type OwnDish, ownName } from './catalogue-maker.ts';
import { readSetting } from './settings.ts';
import { isPlain, OWN_ADDRESS, type Store } from './store.ts';

const CHEAPEST_CENTS = 300;
const MADE_CENTS = 1000;
const MOST_CENTS = 1_000_000;
const SHOWN_WITHIN_MS = 75_000;
const CHOICES = 3;
const LONGEST_WORD = 7;

export interface DishWish {
    readonly from?: number;
    readonly place?: number;
    readonly to?: number;
}

export interface DishWithChoice {
    readonly dish: Dish;
    readonly group: string;
    readonly labels: readonly [string, string, string];
}

function isOwn({ address }: { readonly address: string }): boolean {
    return address.startsWith(OWN_ADDRESS);
}

export function searchWordOf({ name }: Pick<Dish, 'name'>): string {
    const words = name.toLowerCase().match(/[a-z]+/g) ?? [name];
    const longest = words.reduce((one, other) =>
        other.length > one.length ? other : one,
    );
    return longest.slice(0, LONGEST_WORD);
}

export function allergensOf({ terms }: Pick<Dish, 'terms'>): Term[] {
    return terms.filter(({ kind }) => kind === TermKind.Allergen);
}

function labelsOf(group: ChoiceGroup): string[] {
    const labels = group.choices
        .filter(({ available, stock }) => available && stock !== 0)
        .map(({ label }) => label);
    return labels.filter(
        (label) =>
            labels.filter((other) => other.includes(label)).length === 1,
    );
}

function toChosen(dish: Dish): DishWithChoice | null {
    const isOrdered =
        dish.availability === DishAvailability.Available &&
        dish.preorder === null &&
        dish.stock === null &&
        !dish.onePerOrder;
    const [group, another] = dish.choiceGroups.filter(
        ({ required }) => required,
    );
    if (
        !isOrdered ||
        group === undefined ||
        another !== undefined ||
        group.kind !== ChoiceKind.Single ||
        group.shownWhen !== null
    ) {
        return null;
    }
    const [first, second, third] = labelsOf(group);
    return first === undefined || second === undefined || third === undefined
        ? null
        : { dish, group: group.title, labels: [first, second, third] };
}

export class FoundMenu {
    private avoided: Promise<Dish> | null = null;
    private chosen: Promise<DishWithChoice> | null = null;
    private readonly dishes = new Map<string, Promise<Dish>>();
    private known: Promise<Menu> | null = null;
    private maker: Promise<CatalogueMaker> | null = null;
    private other: Promise<Dish> | null = null;
    private readonly packages = new Map<boolean, Promise<Package>>();

    public constructor(
        private readonly store: Store,
        private readonly request: APIRequestContext,
    ) {}

    public read(): Promise<Menu> {
        this.known ??= this.store.menu();
        return this.known;
    }

    public async listed(): Promise<readonly Dish[]> {
        return (await this.read()).dishes.filter(
            (dish) => !dish.hiddenFromList && !isOwn(dish),
        );
    }

    public async dish({
        from = CHEAPEST_CENTS,
        place = 0,
        to = MOST_CENTS,
    }: DishWish = {}): Promise<Dish> {
        const found = (await this.read()).dishes.filter(
            (dish) =>
                isPlain(dish) &&
                (dish.priceCents ?? 0) >= from &&
                (dish.priceCents ?? 0) <= to,
        );
        if (found[place] !== undefined) {
            return found[place];
        }
        const wish = `${from} ${place} ${to}`;
        const making =
            this.dishes.get(wish) ??
            this.makeDish(Math.min(Math.max(MADE_CENTS, from), to));
        this.dishes.set(wish, making);
        return making;
    }

    public dishOf({ dishId }: Pick<PackageItem, 'dishId'>): Promise<Dish> {
        return this.appears(({ dishes }) =>
            dishes.find(({ id }) => id === dishId),
        );
    }

    public async dishWithout(word: string): Promise<Dish> {
        const found = (await this.read()).dishes.find(
            (dish) =>
                isPlain(dish) &&
                !dish.name.toLowerCase().includes(word.toLowerCase()),
        );
        if (found !== undefined) {
            return found;
        }
        this.other ??= this.makeDish(MADE_CENTS, ownName('Bedacht hapje'));
        return this.other;
    }

    public async dishWithAllergens(): Promise<Dish> {
        const found = (await this.listed()).find((dish) =>
            dish.terms.some(({ kind }) => kind === TermKind.Allergen),
        );
        if (found !== undefined) {
            return found;
        }
        this.avoided ??= this.makeDishWithAllergen();
        return this.avoided;
    }

    public async dishWithChoice(): Promise<DishWithChoice> {
        for (const dish of await this.listed()) {
            const chosen = toChosen(dish);
            if (chosen !== null) {
                return chosen;
            }
        }
        this.chosen ??= this.makeDishWithChoice();
        return this.chosen;
    }

    public async package({
        hasChoices = false,
    }: { readonly hasChoices?: boolean } = {}): Promise<Package> {
        const { dishes, packages } = await this.read();
        const found = packages.find(
            (one) =>
                !isOwn(one) &&
                one.available &&
                one.savingCents > 0 &&
                one.items.some(
                    ({ dishId }) =>
                        dishes.find(({ id }) => id === dishId)?.hasChoices,
                ) === hasChoices,
        );
        if (found !== undefined) {
            return found;
        }
        const making =
            this.packages.get(hasChoices) ?? this.makePackage(hasChoices);
        this.packages.set(hasChoices, making);
        return making;
    }

    public async category(fewest = 1): Promise<Category> {
        const listed = await this.listed();
        const found = (await this.read()).categories.find(
            ({ id }) =>
                listed.filter(({ categoryIds }) => categoryIds.includes(id))
                    .length >= fewest,
        );
        if (found === undefined) {
            throw new Error(`No category has ${fewest} dishes.`);
        }
        return found;
    }

    public async dishesIn({
        id,
    }: Pick<Category, 'id'>): Promise<readonly Dish[]> {
        return (await this.listed()).filter(({ categoryIds }) =>
            categoryIds.includes(id),
        );
    }

    public async term(kind: TermKind): Promise<Term> {
        const listed = await this.listed();
        const found = (await this.read()).terms.find(
            (term) =>
                term.kind === kind &&
                listed.some(({ terms }) =>
                    terms.some(({ id }) => id === term.id),
                ),
        );
        if (found === undefined) {
            throw new Error(`No dish has a term of the kind ${kind}.`);
        }
        return found;
    }

    public async shown({ address, id }: OwnDish): Promise<Dish> {
        const dish = await this.appears(({ dishes }) =>
            dishes.find((one) => one.id === id),
        );
        await expect
            .poll(
                async () =>
                    (
                        await this.request.get(
                            new URL(
                                `/product/${address}/`,
                                readSetting('SITE_ADDRESS'),
                            ).href,
                        )
                    ).status(),
                { message: `${address} on the site`, timeout: SHOWN_WITHIN_MS },
            )
            .toBe(200);
        return dish;
    }

    public async removeMade(): Promise<void> {
        await (await this.maker)?.removeMade();
    }

    private async appears<Item>(
        find: (menu: Menu) => Item | undefined,
    ): Promise<Item> {
        const look = async () => find(await this.store.menu());
        await expect
            .poll(async () => (await look()) !== undefined, {
                message: 'the menu has what was made',
                timeout: SHOWN_WITHIN_MS,
            })
            .toBe(true);
        const item = await look();
        if (item === undefined) {
            throw new Error('What was made left the menu again.');
        }
        return item;
    }

    private open(): Promise<CatalogueMaker> {
        this.maker ??= this.signIn();
        return this.maker;
    }

    private async signIn(): Promise<CatalogueMaker> {
        const { request } = this;
        await signInByCall({ request }, await makePerson(request, Role.Owner));
        return new CatalogueMaker({ request });
    }

    private async makeDish(priceCents: number, name?: string): Promise<Dish> {
        const make = await this.open();
        return this.shown(await make.dish({ name, priceCents }));
    }

    private async makeDishWithAllergen(): Promise<Dish> {
        const make = await this.open();
        const { id } = await make.term(TermKind.Allergen);
        return this.shown(await make.dish({ change: { term_ids: [id] } }));
    }

    private async makeDishWithChoice(): Promise<DishWithChoice> {
        const make = await this.open();
        const own = await make.dish();
        const group = await make.group({
            choices: Array.from({ length: CHOICES }, (_, place) => ({
                label: `Verzonnen keuze ${place + 1}`,
            })),
        });
        await make.useGroups(own, [group]);
        const chosen = toChosen(await this.shown(own));
        if (chosen === null) {
            throw new Error(`${own.name} has no choice.`);
        }
        return chosen;
    }

    private async makePackage(hasChoices: boolean): Promise<Package> {
        const make = await this.open();
        const dish = hasChoices
            ? (await this.dishWithChoice()).dish
            : await this.dish();
        const { id } = await make.package(
            [
                { amount: 1, dish },
                { amount: 1, dish: await this.dish({ place: 1 }) },
            ],
            { discountCents: 100, rule: PriceRule.FixedDiscount },
        );
        return this.appears(({ packages }) =>
            packages.find((one) => one.id === id),
        );
    }
}
