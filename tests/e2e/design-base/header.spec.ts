import { expect, type Locator, type Page, test } from '@playwright/test';

const WIDE = { height: 800, width: 1081 };
const LONGEST_HOVER_MS = 2000;

test.use({ viewport: WIDE });

function partsOf(page: Page) {
    const header = page.getByRole('banner');
    const menu = header.getByRole('navigation', { name: 'Hoofdnavigatie' });
    return {
        first: menu.getByRole('button').first(),
        header,
        menu,
        panel: page.locator('[data-slot=navigation-menu-popup]').filter({
            has: page.locator('[data-layout]'),
        }),
        second: menu.getByRole('button').nth(1),
    };
}

async function nameOf(part: Locator): Promise<string> {
    return (await part.innerText()).trim();
}

test.beforeEach(async ({ page }) => {
    await page.goto('/contact/');
});

test('the page has one banner', async ({ page }) => {
    await expect(page.getByRole('banner')).toHaveCount(1);
});

test('a click opens the panel, pointing does not', async ({ page }) => {
    const { first, panel, second } = partsOf(page);
    await page.clock.install();
    await page.reload();
    await expect(first).toHaveAttribute('aria-expanded', 'false');
    await first.hover();
    await page.clock.runFor(LONGEST_HOVER_MS);
    await expect(panel).toHaveCount(0);
    await first.click();
    await expect(panel.getByRole('link').first()).toBeVisible();
    const links = await panel.getByRole('link').allInnerTexts();
    await second.click();
    await expect
        .poll(() => panel.getByRole('link').allInnerTexts())
        .not.toEqual(links);
    await second.click();
    await expect(panel).toHaveCount(0);
});

for (const way of ['Escape', 'beside'] as const) {
    test(`closes by ${way} and gives the focus back`, async ({ page }) => {
        const { first, panel } = partsOf(page);
        await first.click();
        await expect(panel).toBeVisible();
        await (way === 'Escape'
            ? page.keyboard.press('Escape')
            : page.mouse.click(5, WIDE.height - 5));
        await expect(panel).toHaveCount(0);
        await expect(first).toBeFocused();
    });
}

test('Tab goes through the panel and then to the next item', async ({
    page,
}) => {
    const { first, panel, second } = partsOf(page);
    await first.focus();
    await page.keyboard.press('Enter');
    await expect(panel.getByRole('link').last()).toBeVisible();
    for (const link of await panel.getByRole('link').all()) {
        await page.keyboard.press('Tab');
        await expect(link).toBeFocused();
    }
    await page.keyboard.press('Tab');
    await expect(second).toBeFocused();
});

test('the panel closes when the focus leaves the header', async ({ page }) => {
    const { first, header, panel } = partsOf(page);
    await first.focus();
    await page.keyboard.press('Enter');
    await expect(panel).toBeVisible();
    await header.locator(':is(a, button):visible').last().focus();
    await expect(panel).toBeVisible();
    await page.keyboard.press('Tab');
    await expect(panel).toHaveCount(0);
});

test('the picture follows the link', async ({ page }) => {
    const { first, panel } = partsOf(page);
    const pictures = panel.locator('[data-picture]');
    await first.click();
    await expect(pictures.nth(1)).toBeAttached();
    await expect(pictures.first()).toBeVisible();
    await panel.locator('ul').getByRole('link').last().hover();
    await expect(pictures.last()).toBeVisible();
    await expect(pictures.first()).toBeHidden();
});

test('an item without lower items is a link', async ({ page }) => {
    await expect(partsOf(page).menu.getByRole('link').first()).toHaveAttribute(
        'href',
        /^\/[^/]/,
    );
});

test('the script turns the link into a button, without a jump', async ({
    browser,
    page,
}) => {
    const { first } = partsOf(page);
    await expect(first).toHaveAttribute('aria-expanded', 'false');
    const name = await nameOf(first);
    const plain = await browser.newPage({
        javaScriptEnabled: false,
        viewport: WIDE,
    });
    await plain.goto(page.url());
    const link = partsOf(plain)
        .menu.getByRole('link', { exact: true, name })
        .first();
    const [before, after] = await Promise.all([
        link.boundingBox(),
        first.boundingBox(),
    ]);
    expect(after?.width).toBeCloseTo(before?.width ?? 0, 1);
    expect(after?.height).toBeCloseTo(before?.height ?? 0, 1);
    await plain.close();
});

test.describe('without scripts', () => {
    test.use({ javaScriptEnabled: false });

    test('the magnifier goes to the search page', async ({ page }) => {
        await page.goto('/contact/');
        const link = page
            .getByRole('banner')
            .getByRole('link', { exact: true, name: 'Zoeken' });
        await expect(link).not.toHaveAttribute('aria-expanded');
        await link.click();
        await expect(page).toHaveURL(/\/zoeken\/$/);
        await expect(
            page.locator('main input[name=zoek][type=search]'),
        ).toBeVisible();
    });

    test('a main item goes to its page', async ({ page }) => {
        const { menu } = partsOf(page);
        const link = menu.getByRole('link').first();
        const address = (await link.getAttribute('href')) ?? '';
        await expect(link).not.toHaveAttribute('aria-expanded');
        await expect(menu.getByRole('button')).toHaveCount(0);
        await link.click();
        await expect(page).toHaveURL(address);
    });
});
