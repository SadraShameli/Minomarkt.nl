import { MessageKind } from '@minomarkt/shared/values/message-kinds';
import type { Locator, Page } from '@playwright/test';

import { FlowTag } from '@minomarkt/tests/flows';
import { AccountPage } from '../account/account-page.ts';
import { expectAccessible } from '../fixtures/accessibility.ts';
import { expect, test } from '../fixtures/shop.ts';
import { dishOf, dishPage } from './shop-data.ts';

const HEART = /^Bewaar .+ in verlanglijst$/;
const SAVED = 'Toegevoegd aan verlanglijst';
const REMOVED = 'Verwijderd uit verlanglijst';
const LIST = '/account/verlanglijst/';
const WANTED = ['pizza-kompas', 'rol-noorderwind', 'taart-honingraat'] as const;

function heartOfPage(page: Page): Locator {
    return page
        .locator('[data-slot=panels] > section')
        .first()
        .getByRole('button', { name: HEART });
}

function cardOf(page: Page, key: (typeof WANTED)[number]): Locator {
    return page
        .getByRole('main')
        .locator('[data-slot=card]')
        .filter({
            has: page.getByRole('link', {
                exact: true,
                name: dishOf(key).name,
            }),
        });
}

function savedAddresses(page: Page): Promise<(string | null)[]> {
    return page
        .getByRole('main')
        .locator('[data-saved-tile]:not([data-leaving]) :is(h2, h3) a')
        .evaluateAll((links) =>
            links.map((link) => link.getAttribute('href')),
        );
}

test('a visitor without an account sees no hearts', async ({ page }) => {
    await page.goto(dishPage('pizza-kompas'));
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(page.getByRole('button', { name: HEART })).toHaveCount(0);
});

test(
    'a heart saves everywhere, and undo gives the old place back',
    { tag: FlowTag.Account },
    async ({ messages, page }) => {
        test.slow();
        await new AccountPage(page, messages).makeAccount(
            MessageKind.SignInLinkNew,
        );
        for (const key of WANTED) {
            await page.goto(dishPage(key));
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
            .toHaveLength(WANTED.length);
        const before = await savedAddresses(page);
        await expectAccessible(page);
        await cardOf(page, 'rol-noorderwind')
            .getByRole('button', { name: HEART })
            .click();
        await expect(page.getByText(REMOVED).first()).toBeVisible();
        await expect(cardOf(page, 'rol-noorderwind')).toBeHidden();
        await expect
            .poll(() => savedAddresses(page))
            .toHaveLength(WANTED.length - 1);
        await page
            .getByRole('button', { name: /ongedaan maken/i })
            .first()
            .click();
        await expect.poll(() => savedAddresses(page)).toEqual(before);
        await page.reload();
        await expect.poll(() => savedAddresses(page)).toEqual(before);
    },
);
