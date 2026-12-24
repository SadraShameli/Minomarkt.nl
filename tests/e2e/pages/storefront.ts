import { expect, type Locator, type Page } from '@playwright/test';

import type { Hand } from './hand.ts';

export const CookieAnswer = {
    Accept: 'Accepteren',
    Refuse: 'Weiger',
} as const;

type CookieAnswerName = (typeof CookieAnswer)[keyof typeof CookieAnswer];

const CART_COUNT = '[data-mino-header-bar] [data-cart-count]';

export class Storefront {
    public readonly orderBar: Locator;

    public constructor(
        private readonly page: Page,
        private readonly hand: Hand,
    ) {
        this.orderBar = page.locator('[data-mino-order-bar]');
    }

    public async open(url: string): Promise<void> {
        await this.page.goto(url);
    }

    public async answerCookies(answer: CookieAnswerName): Promise<void> {
        const notice = this.page.locator('.mino-consent:not([inert])');
        await this.hand.press(
            notice.getByRole('button', { exact: true, name: answer }),
        );
        await expect(this.page.locator('.mino-consent')).toHaveCount(0);
    }

    public orderButton(id: number): Locator {
        return this.page
            .locator(
                [
                    `button[data-mino-quick-view="${id}"]`,
                    `button[data-mino-bundle-add="${id}"]`,
                    `[data-mino-product-order="${id}"] button[type="submit"]`,
                ].join(', '),
            )
            .filter({ visible: true })
            .first();
    }

    public async order(id: number): Promise<void> {
        await this.hand.press(this.orderButton(id));
    }

    public async cartHolds(count: number): Promise<void> {
        await expect(
            this.page.locator(CART_COUNT).first(),
            'the cart in the header shows the right number',
        ).toHaveText(String(count));
    }
}
