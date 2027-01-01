import type { Locator, Page } from '@playwright/test';

import { pressCounts } from '../fixtures/ready.ts';
import { expect } from '../fixtures/shop.ts';

const COUNT_COOKIE = 'mino_cart_size';
const WINDOWS = '[role=dialog]:not([hidden],[data-consent-notice])';
const FORM_OR_WAITING = 'form, [aria-busy]';
const PRESS_RESTS_MS = 600;
const ORDER = /^(?:Bestellen|Stel samen|Hele pakket|In winkelmandje)/;

export function openWindow(page: Page): Locator {
    return page.locator(WINDOWS);
}

export class OrderSteps {
    public readonly close: Locator;
    public readonly submit: Locator;
    public readonly window: Locator;

    public constructor(public readonly page: Page) {
        this.window = page
            .getByRole('dialog')
            .filter({ has: page.locator(FORM_OR_WAITING) });
        this.close = this.window.getByRole('button', { name: 'Sluiten' });
        this.submit = this.window.locator('button[type=submit]');
    }

    public orderButton(within = this.opening()): Locator {
        return within
            .getByRole('button', { name: ORDER })
            .filter({ visible: true })
            .first();
    }

    public async open(address: string): Promise<void> {
        await this.page.goto(address);
        await this.orderButton().click();
        await this.isReady();
        await pressCounts(this.page);
    }

    public async isReady(): Promise<void> {
        await expect(this.window).toBeVisible();
        await expect(this.submit).toBeVisible();
    }

    public async send(): Promise<void> {
        await this.submit.press('Enter');
    }

    public async submitAgain(): Promise<void> {
        await this.page.clock.fastForward(PRESS_RESTS_MS);
        await this.submit.click();
    }

    public async isGone(): Promise<void> {
        await expect(this.window).toHaveCount(0);
    }

    public group(title: string): Locator {
        return this.window.locator('fieldset').filter({
            has: this.page.locator('legend', { hasText: title }),
            visible: true,
        });
    }

    public choice(group: string, label: string): Locator {
        return this.group(group)
            .locator('[role=radio], [role=checkbox]')
            .and(this.page.getByLabel(label));
    }

    public async costs(euros: string): Promise<void> {
        await expect(this.submit).toContainText(euros);
    }

    public count(): Promise<number> {
        return this.page
            .context()
            .cookies()
            .then((cookies) =>
                Number(
                    (
                        cookies.find(({ name }) => name === COUNT_COOKIE)
                            ?.value ?? '0'
                    ).split('.', 1)[0],
                ),
            );
    }

    public async cartHolds(pieces: number): Promise<void> {
        await expect
            .poll(() => this.count(), { intervals: [100] })
            .toBe(pieces);
    }

    public async scrollsNotSideways(): Promise<void> {
        const wide = await this.window.evaluate((dialog) =>
            [dialog, ...dialog.querySelectorAll<HTMLElement>('div')]
                .filter(
                    (part) =>
                        part.scrollWidth > part.clientWidth + 1 &&
                        getComputedStyle(part).overflowX === 'auto',
                )
                .map((part) => part.getAttribute('class')),
        );
        expect(wide).toEqual([]);
        expect(
            await this.page.evaluate(
                () => document.documentElement.scrollWidth - innerWidth,
            ),
        ).toBeLessThanOrEqual(0);
    }

    private opening(): Locator {
        return this.page.locator('[data-slot=panels] > section').first();
    }
}
