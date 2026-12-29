import { PageLink } from '@minomarkt/web/src/content/utilities/page-link-list';
import type { Page } from '@playwright/test';

import { expect, test } from '../fixtures/shop.ts';

function forgetNewFunctions(): void {
    const drop = (owner: object, names: readonly string[]): void => {
        for (const name of names) {
            Reflect.deleteProperty(owner, name);
        }
    };
    drop(Promise, ['try', 'withResolvers']);
    drop(AbortSignal, ['any']);
    drop(Object, ['groupBy']);
    drop(Map, ['groupBy']);
    drop(Array, ['fromAsync']);
    drop(URL, ['canParse', 'parse']);
    drop(URLSearchParams.prototype, ['size']);
    drop(Element.prototype, ['checkVisibility']);
    drop(Set.prototype, [
        'difference',
        'intersection',
        'isDisjointFrom',
        'isSubsetOf',
        'isSupersetOf',
        'symmetricDifference',
        'union',
    ]);
    drop(globalThis, ['Iterator', 'cancelIdleCallback', 'requestIdleCallback']);
    drop(HTMLElement.prototype, [
        'hidePopover',
        'popover',
        'showPopover',
        'togglePopover',
    ]);
    new MutationObserver(() => {
        for (const part of document.querySelectorAll(
            '[popover], [popovertarget]',
        )) {
            part.removeAttribute('popover');
            part.removeAttribute('popovertarget');
        }
    }).observe(document, { childList: true, subtree: true });
}

const faults: string[] = [];

function dishesOn(page: Page) {
    return page.locator('[data-slot=list-results]').first().locator('h2 a');
}

test.beforeEach(async ({ page }) => {
    faults.length = 0;
    page.on('pageerror', ({ name }) => faults.push(name));
    await page.addInitScript(forgetNewFunctions);
});

test.afterEach(() => {
    expect(faults).toEqual([]);
});

test('an iPhone on iOS 16 turns a page and goes back', async ({
    page,
    pages,
}) => {
    const { address } = await pages.chosen(PageLink.Order);
    await page.goto(address);
    const first = await dishesOn(page).allInnerTexts();
    await page.getByRole('link', { name: 'Pagina 2' }).first().click();
    await expect(page).toHaveURL(/\?pagina=2$/);
    await expect(dishesOn(page).first()).not.toHaveText(first[0] ?? '');
    await page.goBack();
    await expect(dishesOn(page).first()).toHaveText(first[0] ?? '');
});

test('an iPhone on iOS 16 finds a dish', async ({ menu, page }) => {
    const { name } = await menu.dish();
    await page.goto('/zoeken/');
    await page.getByRole('main').getByRole('searchbox').fill(name);
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/\?zoek=/);
    await expect(
        page.getByRole('main').getByRole('link', { name }).first(),
    ).toBeVisible();
});

test('an iPhone on iOS 16 chooses another language', async ({ page }) => {
    await page.goto('/');
    const english = page.locator('header a[hreflang=en]').first();
    await expect(english).toBeHidden();
    await page
        .locator('header button')
        .filter({ hasText: 'Nederlands' })
        .first()
        .click();
    await expect(english).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(english).toBeHidden();
});

test('an iPhone makes no links of its own before the page works', async ({
    page,
}) => {
    for (const address of ['/', '/contact/', '/winkelmandje/', '/zoeken/']) {
        const answer = await page.request.get(address);
        const [head = ''] = (await answer.text()).split('</head>');
        expect(head, address).toContain(
            '<meta name="format-detection" content="telephone=no, date=no, address=no, email=no"/>',
        );
    }
});
