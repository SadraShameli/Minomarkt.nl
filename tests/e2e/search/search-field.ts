import type { Locator, Page } from '@playwright/test';

export const NOTHING_IN_HEADER =
    'Geen gerechten gevonden. Probeer een ander woord, zoals döner of pizza.';
export const FAILED = /^Zoeken lukt nu even niet\./;
export const FOUND = /^\d+ resulta(?:at|ten)$/;

export class SearchField {
    public readonly input: Locator;
    public readonly groups: Locator;
    public readonly results: Locator;
    public readonly spoken: Locator;

    public constructor(private readonly page: Page) {
        this.input = page.getByRole('combobox');
        this.groups = page.locator('[data-slot=combobox-label]');
        this.results = page.getByRole('option');
        this.spoken = page
            .locator('[data-slot=search-field]')
            .getByRole('status');
    }

    public get opener(): Locator {
        return this.page
            .getByRole('banner')
            .getByRole('button', { exact: true, name: 'Zoeken' });
    }

    public result(name: string): Locator {
        return this.results.filter({ hasText: name });
    }

    public async openInHeader(address = '/contact/'): Promise<void> {
        await this.page.goto(address);
        await this.opener.click();
        await this.input.waitFor();
    }

    public async openOnPage(): Promise<void> {
        await this.page.goto('/zoeken/');
        await this.page
            .getByRole('searchbox', { name: 'Zoeken op de site' })
            .click();
        await this.input.waitFor();
    }
}
