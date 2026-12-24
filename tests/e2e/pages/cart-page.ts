import { expect, type Locator, type Page } from '@playwright/test';

import type { Hand } from './hand.ts';

import { centsIn } from '../shop/money.ts';

interface Row {
    each: number;
    name: string;
    quantity: number;
    total: number;
}

export class CartPage {
    public readonly count: Locator;

    public readonly empty: Locator;

    public readonly rows: Locator;

    public readonly toCheckout: Locator;

    public readonly undo: Locator;

    public constructor(
        private readonly page: Page,
        private readonly hand: Hand,
        private readonly url: string,
    ) {
        this.count = page.locator('[data-mino-cart-count]').first();
        this.empty = page.locator('[data-mino-cart-part="empty"]');
        this.rows = page.locator(
            '[data-mino-cart-row]:has([data-mino-qty-input])',
        );
        this.toCheckout = page.locator('[data-mino-cart-checkout]');
        this.undo = page.locator('[data-mino-cart-restore]');
    }

    public async open(): Promise<void> {
        await this.page.goto(this.url);
    }

    public row(name: string): Locator {
        return this.page.locator(
            `[data-mino-cart-row][data-mino-cart-name=${JSON.stringify(name)}]`,
        );
    }

    public async contains(expected: readonly Row[]): Promise<void> {
        await expect(this.rows).toHaveCount(expected.length);
        for (const { each, name, quantity, total } of expected) {
            const row = this.row(name);
            await expect(row, `"${name}" is in the cart`).toHaveCount(1);
            await expect(row.locator('[data-mino-qty-input]')).toHaveValue(
                String(quantity),
            );
            await expect
                .poll(() => this.amountsOf(row), {
                    message: `the prices of "${name}" are right`,
                })
                .toEqual({ each, total });
        }
    }

    public async addsUpTo(cents: number): Promise<void> {
        await expect
            .poll(() => this.total(), { message: 'the total is right' })
            .toBe(cents);
    }

    public async saves(cents: number): Promise<void> {
        await expect
            .poll(async () =>
                centsIn(
                    await this.page
                        .locator('.mino-cart-package__savings')
                        .innerText(),
                ),
            )
            .toBe(cents);
    }

    public async add(name: string): Promise<void> {
        await this.hand.press(
            this.row(name).locator('[data-mino-qty-increase]'),
        );
    }

    public async take(name: string): Promise<void> {
        await this.hand.press(
            this.row(name).locator('[data-mino-qty-decrease]'),
        );
    }

    public async remove(name: string): Promise<void> {
        await this.hand.press(
            this.row(name).locator('.mino-cart-controls__remove'),
        );
    }

    public async putBack(): Promise<void> {
        await this.hand.press(this.undo);
    }

    public async total(): Promise<number> {
        return centsIn(
            await this.page
                .locator('[data-mino-summary="cart"] [data-mino-cart-total]')
                .innerText(),
        );
    }

    private async amountsOf(
        row: Locator,
    ): Promise<Pick<Row, 'each' | 'total'>> {
        const [each, total] = await Promise.all([
            row
                .locator(
                    '.mino-cart-dish__unit, .mino-cart-package__prices > span:first-child',
                )
                .innerText(),
            row
                .locator('.mino-cart-dish__total, .mino-cart-package__total')
                .innerText(),
        ]);

        return { each: centsIn(each), total: centsIn(total) };
    }
}
