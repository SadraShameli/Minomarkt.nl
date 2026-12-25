import { expect, type Locator, type Page } from '@playwright/test';

import type { Hand } from './hand.ts';

interface Sheet {
    close: string;
    opener: string;
    panel: string;
}

export const PhoneSheet = {
    Categories: {
        close: '[data-mino-catalogue-sheet-close]',
        opener: '[data-mino-catalogue-sheet-open]',
        panel: '[data-mino-catalogue-sheet][open]',
    },
    Filters: {
        close: '[data-mino-catalogue-filters-close]',
        opener: '[data-mino-catalogue-filters-open]',
        panel: '[data-mino-catalogue-filters][open]',
    },
    Menu: {
        close: '[data-mino-header-bar-open="mino-header-bar-menu"]',
        opener: '[data-mino-header-bar-open="mino-header-bar-menu"]',
        panel: '#mino-header-bar-menu',
    },
    Search: {
        close: '[data-mino-header-bar-open="mino-header-bar-search"]',
        opener: '[data-mino-header-bar-open="mino-header-bar-search"]',
        panel: '#mino-header-bar-search',
    },
} as const satisfies Record<string, Sheet>;

export class Sheets {
    public constructor(
        private readonly page: Page,
        private readonly hand: Hand,
    ) {}

    public async open(sheet: Sheet): Promise<void> {
        await this.hand.press(this.visible(sheet.opener));
        await expect(this.visible(sheet.panel)).toHaveCount(1);
    }

    public async close(sheet: Sheet): Promise<void> {
        await this.hand.press(this.visible(sheet.close));
        await this.isGone(sheet);
    }

    public async isGone(sheet: Sheet): Promise<void> {
        await expect(
            this.visible(sheet.panel),
            'the sheet is closed',
        ).toHaveCount(0);
    }

    private visible(selector: string): Locator {
        return this.page.locator(selector).filter({ visible: true });
    }
}
