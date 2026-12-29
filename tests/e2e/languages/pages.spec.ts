import { localizedPath } from '@minomarkt/shared/locale-path';
import type { Menu } from '@minomarkt/shared/shapes/catalogue';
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
import {
    chooseLanguage,
    isIn,
    openIn,
    pageIn,
    readKindsOfPage,
} from './in-language.ts';

const LONGEST_MS = 600_000;
const ALL_OTHERS = 'x-default';
const ARTICLE = /^\/kennisbank\/[^/]+\//;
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
    menu: Menu,
    locale: Locale,
    address: string,
): Promise<void> {
    const alternates = page.locator('link[rel=alternate][hreflang]');
    const shown = Object.fromEntries(
        await alternates.evaluateAll((links) =>
            links.map(
                (link) =>
                    [
                        link.getAttribute('hreflang') ?? '',
                        link.getAttribute('href') ?? '',
                    ] as const,
            ),
        ),
    );
    const canonical = page.locator('link[rel=canonical]');
    if ((await canonical.count()) === 0) {
        expect(shown, address).toEqual({});
        return;
    }
    const languages = LOCALES.filter((one) => one in shown);
    const wholeAddress = (language: Locale): string =>
        onSite(pageIn(menu, address, language)).replace(
            /(?<=\/\/[^/]+)\/$/,
            '',
        );
    if (ARTICLE.test(address)) {
        for (const language of languages) {
            expect(shown[language], address).toContain(
                onSite(localizedPath('/kennisbank/', language)),
            );
        }
    } else {
        expect(shown, address).toEqual({
            ...Object.fromEntries(
                languages.map((language) => [language, wholeAddress(language)]),
            ),
            [ALL_OTHERS]: wholeAddress(DEFAULT_LOCALE),
        });
    }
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
        const dutchMenu = await menu.read();
        const names = namesThatStay(
            dutchMenu,
            await store.menu(locale),
            settings,
            await pages.quotedPeople(),
        );
        for (const { address, status } of await readKindsOfPage(menu, pages)) {
            await test.step(address, async () => {
                await openIn(page, DEFAULT_LOCALE, address);
                const dutch = await readTexts(page);

                expect
                    .soft(await openIn(page, locale, address), address)
                    .toBe(status);
                await expectAlternates(page, dutchMenu, locale, address);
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
            const own = onSite(pageIn(dutch, address, locale));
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
    const dutchMenu = await menu.read();
    for (const address of [
        '/producten/?pagina=2',
        '/zoeken/?zoek=pizza',
        dishPage(await menu.dish()),
    ]) {
        await test.step(address, async () => {
            await page.goto(address);
            for (const [from, to] of [
                [Locale.Dutch, Locale.Polish],
                [Locale.Polish, Locale.Arabic],
                [Locale.Arabic, Locale.Dutch],
            ] as const) {
                await chooseLanguage(page, from, to);
                await expect(page).toHaveURL(
                    onSite(pageIn(dutchMenu, address, to)),
                );
                await isIn(page, to);
            }
        });
    }
});

test('the words of another language are no address', async ({
    menu,
    request,
}) => {
    const dutchMenu = await menu.read();
    const { categories, dishes } = dutchMenu;
    const translated = [
        ...categories.map(categoryPage),
        ...dishes.map(dishPage),
    ].find(
        (address) =>
            new Set(
                LOCALES.map((locale) =>
                    pageIn(dutchMenu, address, locale).split('/').at(-2),
                ),
            ).size > 2,
    );
    expect(translated).toBeDefined();
    for (const address of ['/cookiebeleid/', translated ?? '/contact/']) {
        const right = pageIn(dutchMenu, address, Locale.Polish);
        for (const other of LOCALES) {
            const asked = pageIn(dutchMenu, address, other).replace(
                /^(?:\/(?:ar|de|en|fa|pl|tr|uk)(?=\/))?/,
                '/pl',
            );
            const answer = await request.get(onSite(asked), {
                maxRedirects: 0,
            });
            await test.step(asked, () => {
                expect(answer.status()).toBe(asked === right ? 200 : 404);
                expect(answer.headers().location).toBeUndefined();
            });
        }
    }
});

test('a chosen language is still there at the next visit', async ({ page }) => {
    await page.goto('/contact/');
    await chooseLanguage(page, Locale.Dutch, Locale.Turkish);
    await isIn(page, Locale.Turkish);
    await page.goto('/producten/');
    await expect(page).toHaveURL(onSite('/tr/siparis/'));
    await chooseLanguage(page, Locale.Turkish, Locale.Dutch);
    await isIn(page, Locale.Dutch);
    await page.goto('/producten/');
    await expect(page).toHaveURL(onSite('/producten/'));
});

test('the title of a dish and of the search is in the language', async ({
    menu,
    page,
}) => {
    const { dishes } = await menu.read();
    const [dish] = dishes.toSorted(
        (one, next) => one.name.length - next.name.length,
    );
    expect(dish).toBeDefined();
    const titles = new Set<string>();
    for (const locale of LOCALES) {
        await openIn(page, locale, '/zoeken/?zoek=pizza');
        titles.add(await page.title());
        await openIn(page, locale, dish ? dishPage(dish) : '');
        titles.add(await page.title());
    }
    expect(titles.size).toBeGreaterThanOrEqual(LOCALES.length * 2 - 1);
});
