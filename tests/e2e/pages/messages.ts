import { expect, type Locator, type Page } from '@playwright/test';

import type { Hand } from './hand.ts';

export class Messages {
    public readonly cards: Locator;

    public constructor(
        page: Page,
        private readonly hand: Hand,
    ) {
        this.cards = page.locator('[data-mino-toasts-stack] [data-mino-toast]');
    }

    public async undo(): Promise<void> {
        const button = this.cards.locator('[data-mino-toast-undo]');
        await expect(button).toBeVisible();
        await this.hand.press(button);
    }
}
