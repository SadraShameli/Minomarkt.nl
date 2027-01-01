import type { Category, Dish } from '@minomarkt/shared/shapes/catalogue';
import type { Term } from '@minomarkt/shared/shapes/choices';
import { TermKind } from '@minomarkt/shared/values/catalogue';
import type { Locator, Page } from '@playwright/test';

import { type FoundMenu, searchWordOf } from '../fixtures/found-menu.ts';
import { isAlive } from '../fixtures/ready.ts';
import { expect } from '../fixtures/shop.ts';
import { OWN_ADDRESS } from '../fixtures/store.ts';

export const ORDER_PAGE = '/producten/';
const STACKED_BELOW = 1001;
export const DISHES_ON_PAGE = 12;
const ALL_INGREDIENTS = /^Toon alle \d+ ingrediënten/;

export interface ChosenDishes {
    readonly category: Category;
    readonly fitting: readonly string[];
    readonly names: readonly string[];
    readonly term: Term;
}

export function searchPage(dish: Dish): string {
    return `${ORDER_PAGE}?zoek=${searchWordOf(dish)}`;
}

export async function namesWhere(
    menu: FoundMenu,
    fits: (dish: Dish) => boolean,
): Promise<string[]> {
    return (await menu.listed())
        .filter(fits)
        .map(({ name }) => name.replaceAll(/\s+/g, ' ').trim())
        .toSorted();
}

export function namesIn(
    menu: FoundMenu,
    ...categories: readonly Pick<Category, 'id'>[]
): Promise<string[]> {
    return namesWhere(menu, ({ categoryIds }) =>
        categories.some(({ id }) => categoryIds.includes(id)),
    );
}

export function namesWith(
    menu: FoundMenu,
    term: Pick<Term, 'id'>,
): Promise<string[]> {
    return namesWhere(menu, ({ terms }) =>
        terms.some(({ id }) => id === term.id),
    );
}

export async function twoCategories(
    menu: FoundMenu,
): Promise<readonly [Category, Category]> {
    const [first, second] = await menu.categories(2, DISHES_ON_PAGE / 2);
    if (first === undefined || second === undefined) {
        throw new Error('The menu needs two small categories.');
    }
    return [first, second];
}

export async function smallestTerm(
    menu: FoundMenu,
    kind: TermKind,
): Promise<{ readonly names: readonly string[]; readonly term: Term }> {
    const { terms } = await menu.read();
    const used = await Promise.all(
        terms
            .filter((term) => term.kind === kind)
            .map(async (term) => ({
                names: await namesWith(menu, term),
                term,
            })),
    );
    const [smallest] = used
        .filter(({ names }) => names.length > 0)
        .toSorted((one, other) => one.names.length - other.names.length);
    if (smallest === undefined) {
        throw new Error(`No dish has a ${kind}.`);
    }
    return smallest;
}

export async function narrowed(menu: FoundMenu): Promise<ChosenDishes> {
    const { terms } = await menu.read();
    const ingredients = terms.filter(
        ({ kind }) => kind === TermKind.Ingredient,
    );
    for (const category of await menu.categories(2, DISHES_ON_PAGE)) {
        const names = await namesIn(menu, category);
        for (const term of ingredients) {
            const fitting = await namesWhere(
                menu,
                (dish) =>
                    dish.categoryIds.includes(category.id) &&
                    dish.terms.some(({ id }) => id === term.id),
            );
            if (fitting.length > 0 && fitting.length < names.length) {
                return { category, fitting, names, term };
            }
        }
    }
    throw new Error('No ingredient divides a category.');
}

export class CatalogueSteps {
    public readonly count: Locator;
    public readonly list: Locator;
    public readonly title: Locator;

    public constructor(public readonly page: Page) {
        this.list = page.getByRole('region', { name: 'Gerechten' });
        this.title = page.getByRole('heading', { level: 1 });
        this.count = page
            .getByRole('main')
            .getByRole('status')
            .filter({ hasText: /gerecht|drank/, visible: true })
            .first();
    }

    public async shownNames(): Promise<string[]> {
        const names = await this.list
            .locator('[data-slot=card] h2')
            .filter({
                hasNot: this.page.locator(`a[href*="/${OWN_ADDRESS}"]`),
            })
            .allInnerTexts();
        return names
            .map((name) => name.replaceAll(/\s+/g, ' ').trim())
            .toSorted();
    }

    public async shows(names: readonly string[]): Promise<void> {
        await expect.poll(() => this.shownNames()).toEqual(names);
    }

    public async showsFirstOf(names: readonly string[]): Promise<void> {
        await expect
            .poll(async () => {
                const shown = await this.shownNames();
                return (
                    shown.length === Math.min(names.length, DISHES_ON_PAGE) &&
                    shown.every((name) => names.includes(name))
                );
            })
            .toBe(true);
    }

    public card(name: string): Locator {
        return this.list.locator('[data-slot=card]').filter({
            has: this.page.getByRole('link', { exact: true, name }),
        });
    }

    public async chooseCategory(name: string): Promise<void> {
        if (this.isStacked()) {
            await this.bar().getByRole('button').first().click();
        }
        const category = this.page
            .getByRole('navigation', { exact: true, name: 'Categorie' })
            .filter({ visible: true })
            .getByRole('link')
            .filter({ hasText: name });
        await isAlive(category);
        await category.click();
        await expect(this.page.getByRole('dialog')).toHaveCount(0);
    }

    public async closeSearch(): Promise<void> {
        await this.bar()
            .getByRole('button', { exact: true, name: 'Zoeken sluiten' })
            .click();
    }

    public async openFilters(): Promise<Locator> {
        await this.page
            .getByRole('main')
            .getByRole('button', { name: /^Filters/ })
            .filter({ visible: true })
            .click();
        const sheet = this.page.getByRole('dialog', { name: 'Filters' });
        await expect(sheet).toBeVisible();
        await sheet.getByRole('button', { name: ALL_INGREDIENTS }).click();
        return sheet;
    }

    public async search(word: string): Promise<void> {
        if (this.isStacked()) {
            await this.bar()
                .getByRole('button', { name: 'Zoek een gerecht' })
                .click();
        }
        await this.page
            .getByRole('main')
            .getByRole('searchbox', { name: 'Zoek een gerecht' })
            .filter({ visible: true })
            .fill(word);
    }

    public isStacked(): boolean {
        return (this.page.viewportSize()?.width ?? 0) < STACKED_BELOW;
    }

    private bar(): Locator {
        return this.page.getByRole('navigation', {
            name: 'Categorie, filters en zoeken',
        });
    }
}
