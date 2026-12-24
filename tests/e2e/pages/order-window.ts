import { expect, type Locator, type Page } from '@playwright/test';

import type { Choice, Dish } from '../shop/catalogue.ts';
import type { Hand } from './hand.ts';

import { centsIn } from '../shop/money.ts';

const DOUBLE_PRESS = 600;
const CHOSEN = 'input[data-mino-option-input]:checked:not(:disabled)';

export class OrderWindow {
    public readonly root: Locator;

    public readonly amount: Locator;

    public readonly back: Locator;

    public readonly close: Locator;

    public readonly more: Locator;

    public readonly quantity: Locator;

    public readonly submit: Locator;

    private pressedAt = 0;

    public constructor(
        private readonly page: Page,
        private readonly hand: Hand,
    ) {
        this.root = page.locator('.modal.show');
        this.amount = this.root.locator('[data-mino-window-total]');
        this.back = this.root.locator('[data-mino-bundle-configure-back]');
        this.close = this.root.locator('.mino-window__close');
        this.more = this.root.locator(
            '.mino-window__stepper [data-mino-qty-increase]',
        );
        this.quantity = this.root.locator('[data-mino-qty-input]');
        this.submit = this.root.locator('.mino-window__submit');
    }

    public async isReady(): Promise<void> {
        await expect(this.submit, 'the order window is open').toBeVisible();
        await expect(this.root).toHaveCSS('opacity', '1');
    }

    public async choose(
        choices: readonly Choice[],
        part: Locator = this.root,
    ): Promise<void> {
        for (const { group, options } of choices) {
            const box = part.locator(`[data-mino-option-group="${group.key}"]`);
            for (const { slug } of options) {
                const input = box.locator(`input[value="${slug}"]`);
                if (!(await input.isChecked())) {
                    await this.hand.press(
                        box.locator(
                            `[data-mino-option-item]:has(input[value="${slug}"])`,
                        ),
                    );
                }
                await expect(input).toBeChecked();
            }
        }
    }

    public async costOf(
        dish: Dish,
        part: Locator = this.root,
    ): Promise<number> {
        const chosen = await part
            .locator('[data-mino-option-group]:not([hidden])')
            .evaluateAll(
                (groups, selector) =>
                    groups.map((group) => ({
                        key: group.getAttribute('data-mino-option-group'),
                        slugs: [
                            ...group.querySelectorAll<HTMLInputElement>(
                                selector,
                            ),
                        ].map(({ value }) => value),
                    })),
                CHOSEN,
            );

        return chosen.reduce(
            (sum, { key, slugs }) =>
                sum +
                (dish.groups.find((group) => group.key === key)?.options ?? [])
                    .filter(({ slug }) => slugs.includes(slug))
                    .reduce((costs, { cost }) => costs + cost, 0),
            0,
        );
    }

    public async shows(cents: number): Promise<void> {
        await expect
            .poll(async () => centsIn(await this.amount.innerText()), {
                message: 'the button of the window shows the right price',
            })
            .toBe(cents);
    }

    public stepAt(position: number): Locator {
        return this.root.locator('[data-mino-bundle-step]').nth(position);
    }

    public async isAt(position: number): Promise<void> {
        await expect(
            this.stepAt(position),
            `step ${position + 1} of the package is open`,
        ).toBeVisible();
        await expect(
            this.root.locator('[data-mino-bundle-step]:visible'),
        ).toHaveCount(1);
    }

    public async next(position: number): Promise<void> {
        await this.pressSubmit();
        await this.isAt(position);
    }

    public async increase(times: number): Promise<void> {
        const before = Number(await this.quantity.inputValue());
        for (let time = 1; time <= times; time++) {
            await this.hand.press(this.more);
            await expect(this.quantity).toHaveValue(String(before + time));
        }
    }

    public async orderWithKeyboard(amount: number): Promise<void> {
        await this.hand.press(this.quantity);
        await this.page.keyboard.press('ControlOrMeta+A');
        await this.page.keyboard.type(String(amount));
        await expect(this.quantity).toHaveValue(String(amount));
        await this.page.keyboard.press('Enter');
        await this.isGone();
    }

    public async order(): Promise<void> {
        await this.pressSubmit();
        await this.isGone();
    }

    private async pressSubmit(): Promise<void> {
        const rest = this.pressedAt + DOUBLE_PRESS - Date.now();
        if (rest > 0) {
            await this.page.waitForTimeout(rest);
        }
        await this.hand.press(this.submit);
        this.pressedAt = Date.now();
    }

    public async isGone(): Promise<void> {
        await expect(this.root, 'the order window is closed').toHaveCount(0);
        await expect(this.page.locator('.modal-backdrop')).toHaveCount(0);
    }
}
