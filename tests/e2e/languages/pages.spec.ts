import {
    languageAlternates,
    localizedPath,
} from '@minomarkt/shared/locale-path';
import {
    DEFAULT_LOCALE,
    Locale,
    LOCALES,
} from '@minomarkt/shared/values/locale';
import { messagesIn } from '@minomarkt/web/src/lib/i18n/messages/index';
import type { Page } from '@playwright/test';

import { ONE_PROJECT, onSite } from '../findability/look.ts';
import { expect, test } from '../fixtures/shop.ts';
import { chooseBefore, NOTHING } from '../measuring/visit.ts';
import { categoryPage, dishPage, packagePage } from '../menu/shop-data.ts';
import { dutchLeft, namesThatStay, readTexts } from './dutch-left.ts';
import { isIn, languageLink, openIn, readKindsOfPage } from './in-language.ts';

const LONGEST_MS = 600_000;
const OTHERS = LOCALES.filter((locale) => locale !== DEFAULT_LOCALE);
const PARTS = Object.keys(messagesIn(DEFAULT_LOCALE)).join('|');
const KEY_OF_TEXT = new RegExp(
    String.raw`(?:^|\s)(?:${PARTS})(?:\.\w+)+(?:\s|$)|\{\w+\}`,
);

test.beforeEach(async ({ context }, { project }) => {
    test.skip(
        project.name !== ONE_PROJECT,
        'The words of a page are the same in every browser.',
    );
    await chooseBefore(context, NOTHING);
});

async function expectAlternates(
    page: Page,
    locale: Locale,
    address: string,
): Promise<void> {
    const alternates = page.locator('link[rel=alternate][hreflang]');
    const shown = Object.fromEntries(
        await alternates.evaluateAll((links) =>
            links.map((link) => [
                link.getAttribute('hreflang'),
                link.getAttribute('href'),
            ]),
        ),
    );
    const canonical = page.locator('link[rel=canonical]');
    if ((await canonical.count()) === 0) {
        expect(shown, address).toEqual({});
        return;
    }
    const languages = LOCALES.filter((one) => one in shown);
    expect(shown, address).toEqual(
        Object.fromEntries(
            Object.entries(languageAlternates(address, languages)).map(
                ([language, place]) => [
                    language,
                    onSite(place).replace(/(?<=\/\/[^/]+)\/$/, ''),
                ],
            ),
        ),
    );
    await expect(canonical).toHaveAttribute(
        'href',
        shown[locale] ?? shown[DEFAULT_LOCALE] ?? '',
    );
}

for (const locale of OTHERS) {
    test(`every kind of page is whole in ${locale}`, async ({
        menu,
        page,
        pages,
        settings,
        store,
    }) => {
        test.setTimeout(LONGEST_MS);
        const names = namesThatStay(
            await menu.read(),
            await store.menu(locale),
            settings,
        );
        for (const { address, status } of await readKindsOfPage(menu, pages)) {
            await test.step(address, async () => {
                await openIn(page, DEFAULT_LOCALE, address);
                const dutch = await readTexts(page);

                expect
                    .soft(await openIn(page, locale, address), address)
                    .toBe(status);
                await expectAlternates(page, locale, address);
                const shown = await readTexts(page);
                expect
                    .soft(
                        shown.filter((text) => KEY_OF_TEXT.test(text)),
                        `no key instead of a text on ${address}`,
                    )
                    .toEqual([]);
                expect
                    .soft(
                        dutchLeft(dutch, shown, names),
                        `Dutch on ${localizedPath(address, locale)}`,
                    )
                    .toEqual([]);
            });
        }
    });
}

test('Google is offered what has a name of its own in a language', async ({
    menu,
    page,
    request,
    store,
}) => {
    test.setTimeout(LONGEST_MS);
    const dutch = await menu.read();
    const sitemap = await (await request.get(onSite('/sitemap.xml'))).text();
    for (const locale of OTHERS) {
        const translated = await store.menu(locale);
        const renamed = <Item extends { id: string; name: string }>(
            items: readonly Item[],
            others: readonly Item[],
        ): Item | undefined =>
            items.find(({ id, name }) =>
                others.some((other) => other.id === id && other.name !== name),
            );
        const category = renamed(dutch.categories, translated.categories);
        const dish = renamed(dutch.dishes, translated.dishes);
        const box = renamed(dutch.packages, translated.packages);
        const addresses = [
            ...(category ? [categoryPage(category)] : []),
            ...(dish ? [dishPage(dish)] : []),
            ...(box ? [packagePage(box)] : []),
        ];
        expect(addresses.length, `names in ${locale}`).toBeGreaterThan(0);
        for (const address of addresses) {
            const own = onSite(localizedPath(address, locale));
            await test.step(own, async () => {
                await openIn(page, locale, address);
                await expect(
                    page.locator('link[rel=canonical]'),
                ).toHaveAttribute('href', own);
                await expect(
                    page.locator(`link[rel=alternate][hreflang=${locale}]`),
                ).toHaveAttribute('href', own);
                expect(sitemap).toContain(`<loc>${own}</loc>`);
            });
        }
    }
});

test('another language opens the same page with the same filters', async ({
    menu,
    page,
}) => {
    for (const address of [
        '/producten/?_paged=2',
        '/?s=pizza',
        dishPage(await menu.dish()),
    ]) {
        await test.step(address, async () => {
            await page.goto(address);
            for (const [from, to] of [
                [Locale.Dutch, Locale.Polish],
                [Locale.Polish, Locale.Arabic],
                [Locale.Arabic, Locale.Dutch],
            ] as const) {
                await languageLink(page, from, to).click();
                await expect(page).toHaveURL(
                    onSite(localizedPath(address, to)),
                );
                await isIn(page, to);
            }
        });
    }
});

test('a chosen language is still there at the next visit', async ({ page }) => {
    await page.goto('/contact/');
    await languageLink(page, Locale.Dutch, Locale.Turkish).click();
    await isIn(page, Locale.Turkish);
    await page.goto('/producten/');
    await expect(page).toHaveURL(onSite('/tr/producten/'));
    await languageLink(page, Locale.Turkish, Locale.Dutch).click();
    await isIn(page, Locale.Dutch);
    await page.goto('/producten/');
    await expect(page).toHaveURL(onSite('/producten/'));
});

test('the title of a dish and of the search is in the language', async ({
    menu,
    page,
}) => {
    const dish = await menu.dish();
    const titles = new Set<string>();
    for (const locale of LOCALES) {
        await openIn(page, locale, '/?s=pizza');
        titles.add(await page.title());
        await openIn(page, locale, dishPage(dish));
        titles.add(await page.title());
    }
    expect(titles.size).toBeGreaterThanOrEqual(LOCALES.length * 2 - 1);
});
