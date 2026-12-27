import { categories, dishes } from '@minomarkt/infra/start-data/data/dishes';
import type { Locator, Page } from '@playwright/test';

import { expect } from '../fixtures/shop.ts';

type Dish = (typeof dishes)[number];

export const ORDER_PAGE = '/producten/';
const STACKED_BELOW = 1001;

export const listedDishes = dishes.filter(
    ({ isHidden, state }) => state === 'published' && !isHidden,
);

export function namesWhere(fits: (dish: Dish) => boolean): string[] {
    return listedDishes
        .filter(fits)
        .map(({ name }) => name)
        .toSorted();
}

export function namesIn(...keys: readonly string[]): string[] {
    return namesWhere((dish) =>
        dish.categories.some((key) => keys.includes(key)),
    );
}

export function namesWith(term: Dish['terms'][number]): string[] {
    return namesWhere(({ terms }) => terms.includes(term));
}

export function categoryOf(key: (typeof categories)[number]['key']) {
    const category = categories.find((one) => one.key === key);
    if (category === undefined) {
        throw new Error(`The invented data has no category ${key}.`);
    }
    return category;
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
            .allInnerTexts();
        return names
            .map((name) => name.replaceAll(/\s+/g, ' ').trim())
            .toSorted();
    }

    public async shows(names: readonly string[]): Promise<void> {
        await expect.poll(() => this.shownNames()).toEqual(names);
    }

    public card(name: string): Locator {
        return this.list
            .locator('[data-slot=card]')
            .filter({
                has: this.page.getByRole('link', { exact: true, name }),
            });
    }

    public async chooseCategory(name: string): Promise<void> {
        if (this.isStacked()) {
            await this.bar().getByRole('button').first().click();
        }
        await this.page
            .getByRole('navigation', { exact: true, name: 'Categorie' })
            .filter({ visible: true })
            .getByRole('link')
            .filter({ hasText: name })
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
