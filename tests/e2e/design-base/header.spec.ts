import type { Locator, Page } from '@playwright/test';
import { z } from 'zod';

import { expect, test } from '../content/content-test.ts';
import { ONE_PROJECT } from '../menu/shop-data.ts';

const WIDE = { height: 800, width: 1081 };
const MENUS = 'menus';
const MAIN_MENU = 'main';
const LOOK_AGAIN_MS = 1000;
const LOADED = '[data-slot=navigation-menu-trigger]';

const Items = z.object({ items: z.array(z.unknown()) });

test.use({ viewport: WIDE });

function partsOf(page: Page) {
    const header = page.getByRole('banner');
    const menu = header.getByRole('navigation', { name: 'Hoofdnavigatie' });
    return {
        first: menu.locator(LOADED).first(),
        header,
        menu,
        panel: page.locator('[data-slot=navigation-menu-popup]').filter({
            has: page.locator('[data-layout]'),
        }),
        second: menu.locator(LOADED).nth(1),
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

async function pointAt(page: Page, part: Locator): Promise<void> {
    await expect(page.locator(LOADED).first()).toBeVisible();
    const box = await part.boundingBox();
    if (box === null) {
        throw new Error('The part is not on the screen.');
    }
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, {
        steps: 5,
    });
}

test('pointing opens a panel, goes on to the next and closes', async ({
    page,
}) => {
    const { first, panel, second } = partsOf(page);
    await pointAt(page, first);
    await expect(first).toHaveAttribute('aria-expanded', 'true');
    await pointAt(page, second);
    await expect(second).toHaveAttribute('aria-expanded', 'true');
    await expect(panel).toBeVisible();
    await page.mouse.move(WIDE.width / 2, WIDE.height - 5, { steps: 5 });
    await expect(panel).toHaveCount(0);
});

test('a click on what pointing opened keeps it open', async ({ page }) => {
    const { first, panel } = partsOf(page);
    await pointAt(page, first);
    await expect(first).toHaveAttribute('aria-expanded', 'true');
    await page.mouse.down();
    await page.mouse.up();
    await page.mouse.move(WIDE.width / 2, WIDE.height - 5, { steps: 5 });
    await expect(panel.getByRole('link').first()).toBeVisible();
});

test('the search stays open once a word stands in it', async ({ page }) => {
    const { first, header } = partsOf(page);
    const opener = header.getByRole('button', { exact: true, name: 'Zoeken' });
    await pointAt(page, opener);
    const field = page.getByRole('combobox', { name: /zoek/i });
    await expect(field).toBeFocused();
    await field.fill('pizza');
    await pointAt(page, first);
    await expect(first).toHaveAttribute('aria-expanded', 'false');
    await expect(field).toHaveValue('pizza');
});

test('pointing opens the languages and leaving closes them', async ({
    page,
}) => {
    const { header } = partsOf(page);
    const languages = header.getByRole('list', { name: 'Taal' });
    await pointAt(page, header.locator('button[popovertarget]'));
    await expect(languages).toBeVisible();
    await page.mouse.move(5, WIDE.height - 5, { steps: 5 });
    await expect(languages).toBeHidden();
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

test.describe('a main menu with one item more', () => {
    test.beforeEach(({}, { project }) => {
        test.skip(
            project.name !== ONE_PROJECT,
            'The menu belongs to the whole shop, so one browser changes it.',
        );
    });

    test('an item without lower items is a link', async ({ content, page }) => {
        const { first, menu } = partsOf(page);
        const name = `Proef${crypto.randomUUID().slice(0, 4)}`;
        const stored = await content.find(MENUS, 'place', MAIN_MENU);
        const { items } = Items.parse(stored);
        const save = (wanted: readonly unknown[]) =>
            content.change(MENUS, stored.id, {
                _status: 'published',
                items: wanted,
            });
        try {
            await save([
                ...items,
                { kind: 'own_address', text: name, url: '/menu/' },
            ]);
            await expect(async () => {
                await page.goto('/contact/');
                await expect(menu.getByText(name)).toBeVisible({
                    timeout: LOOK_AGAIN_MS,
                });
            }).toPass();
            await expect(first).toHaveAttribute('aria-expanded', 'false');
            const link = menu.getByRole('link', { exact: true, name });
            await expect(link).toHaveAttribute('href', '/menu/');
            await expect(link).not.toHaveAttribute('aria-expanded');
        } finally {
            await save(items);
        }
    });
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
