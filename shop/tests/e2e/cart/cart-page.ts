import type { Locator, Page } from '@playwright/test';

import type { dishes } from '../../../infra/start-data/data/dishes.ts';
import type { packages } from '../../../infra/start-data/data/packages.ts';
import { expect } from '../fixtures/shop.ts';
import { OrderSteps } from '../menu/order-steps.ts';
import {
    dishOf,
    dishPage,
    packageOf,
    packagePage,
} from '../menu/shop-data.ts';

export type DishKey = (typeof dishes)[number]['key'];
export type PackageKey = (typeof packages)[number]['key'];

export const CART = '/cart/';
export const CHECKOUT = '/afrekenen/';

const ACTION_HEADER = 'next-action';

export class CartPage {
    public readonly lines: Locator;
    public readonly title: Locator;

    private readonly steps: OrderSteps;

    public constructor(public readonly page: Page) {
        this.steps = new OrderSteps(page);
        this.lines = page.locator('#cart-lines > li');
        this.title = page.getByRole('heading', { level: 1 });
    }

    public async open(): Promise<void> {
        await this.page.goto(CART);
        await expect(this.title).toBeVisible();
    }

    public async addDish(
        key: DishKey,
        choice?: { readonly group: string; readonly label: string },
    ): Promise<void> {
        const before = await this.steps.count();
        await this.page.goto(dishPage(key));
        await this.steps.orderButton().click();
        if (dishOf(key).choiceGroups.length > 0) {
            await this.steps.isReady();
            if (choice) {
                await this.steps.choice(choice.group, choice.label).check();
            }
            await this.steps.submit.click();
            await this.steps.isGone();
        }
        await this.steps.cartHolds(before + 1);
    }

    public async addPackage(key: PackageKey): Promise<void> {
        const before = await this.steps.count();
        await this.page.goto(packagePage(key));
        await this.steps.orderButton().click();
        await this.steps.cartHolds(before + 1);
    }

    public holds(pieces: number): Promise<void> {
        return this.steps.cartHolds(pieces);
    }

    public line(name: string): Locator {
        return this.lines.filter({
            has: this.page.getByRole('heading', {
                exact: true,
                level: 2,
                name,
            }),
        });
    }

    public dish(key: DishKey): Locator {
        return this.line(dishOf(key).name);
    }

    public package(key: PackageKey): Locator {
        return this.line(packageOf(key).name);
    }

    public amount(line: Locator): Locator {
        return line.getByRole('spinbutton');
    }

    public more(line: Locator): Locator {
        return line.getByRole('button', { name: 'Verhogen' });
    }

    public bin(line: Locator): Locator {
        return line.getByRole('button', { name: /^Verwijder / });
    }

    public async setAmount(line: Locator, pieces: number): Promise<void> {
        await this.amount(line).fill(String(pieces));
        await this.amount(line).press('Enter');
    }

    public message(text: RegExp | string): Locator {
        return this.page.locator('[data-slot=toast]').filter({
            hasText: text,
        });
    }

    public undo(name: string): Locator {
        return this.message(`${name} verwijderd uit winkelmandje`).getByRole(
            'button',
            { name: 'Ongedaan maken' },
        );
    }

    public async takeBack(name: string): Promise<void> {
        await this.page.locator('[data-slot=toast]:not([inert])').hover();
        await this.undo(name).press('Enter');
    }

    public checkout(): Locator {
        return this.page
            .getByRole('complementary', { name: 'Overzicht' })
            .getByRole('link', { name: 'Naar afrekenen' });
    }

    public overview(): Locator {
        return this.page.getByRole('complementary', { name: 'Overzicht' });
    }

    public countChanges(): () => number {
        let sent = 0;
        this.page.on('request', (request) => {
            if (request.headers()[ACTION_HEADER] !== undefined) {
                sent += 1;
            }
        });
        return () => sent;
    }

    public async loseNextAnswer(): Promise<void> {
        let isLost = false;
        await this.page.route('**/*', async (route) => {
            if (
                isLost ||
                route.request().headers()[ACTION_HEADER] === undefined
            ) {
                await route.fallback();
                return;
            }
            isLost = true;
            await route.fetch();
            await route.abort();
        });
    }

    public async slowDown(milliseconds: number): Promise<void> {
        await this.page.route(`**${CART}`, async (route) => {
            if (route.request().headers()[ACTION_HEADER] !== undefined) {
                await new Promise((resolve) => {
                    setTimeout(resolve, milliseconds);
                });
            }
            await route.continue();
        });
    }
}
