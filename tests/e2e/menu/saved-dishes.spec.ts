import { MessageKind } from '@minomarkt/shared/values/message-kinds';
import type { Locator, Page } from '@playwright/test';

import { AccountPage } from '../account/account-page.ts';
import { expectAccessible } from '../fixtures/accessibility.ts';
import { expect, test } from '../fixtures/shop.ts';
import { dishPage } from './shop-data.ts';

const HEART = /^Bewaar .+ in verlanglijst$/;
const SAVED = 'Toegevoegd aan verlanglijst';
const REMOVED = 'Verwijderd uit verlanglijst';
const LIST = '/account/verlanglijst/';
const PLACES = [0, 1, 2] as const;

function heartOfPage(page: Page): Locator {
    return page
        .locator('[data-slot=panels] > section')
        .first()
        .getByRole('button', { name: HEART });
}

function cardOf(page: Page, name: string): Locator {
    return page
        .getByRole('main')
        .locator('[data-slot=card]')
        .filter({
            has: page.getByRole('link', { exact: true, name }),
        });
}

function savedAddresses(page: Page): Promise<(string | null)[]> {
    return page
        .getByRole('main')
        .locator('[data-saved-tile]:not([data-leaving]) :is(h2, h3) a')
        .evaluateAll((links) => links.map((link) => link.getAttribute('href')));
}

test('a visitor without an account sees no hearts', async ({ menu, page }) => {
    await page.goto(dishPage(await menu.dish()));
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(page.getByRole('button', { name: HEART })).toHaveCount(0);
});

test(
    'a heart saves everywhere, and undo gives the old place back',
    async ({ menu, messages, page }) => {
        test.slow();
        await new AccountPage(page, messages).makeAccount(
            MessageKind.SignInLinkNew,
        );
        const { name } = await menu.dish({ place: 1 });
        for (const place of PLACES) {
            await page.goto(dishPage(await menu.dish({ place })));
            await heartOfPage(page).click();
            await expect(page.getByText(SAVED).first()).toBeVisible();
            await expect(heartOfPage(page)).toHaveAttribute(
                'aria-pressed',
                'true',
            );
        }

        await page.goto(LIST);
        await expect
            .poll(() => savedAddresses(page))
            .toHaveLength(PLACES.length);
        const before = await savedAddresses(page);
        await expectAccessible(page);
        await cardOf(page, name)
            .getByRole('button', { name: HEART })
            .click();
        await expect(page.getByText(REMOVED).first()).toBeVisible();
        await expect(cardOf(page, name)).toBeHidden();
        await expect
            .poll(() => savedAddresses(page))
            .toHaveLength(PLACES.length - 1);
        await page
            .getByRole('button', { name: /ongedaan maken/i })
            .first()
            .click();
        await expect.poll(() => savedAddresses(page)).toEqual(before);
        await page.reload();
        await expect.poll(() => savedAddresses(page)).toEqual(before);
    },
);
