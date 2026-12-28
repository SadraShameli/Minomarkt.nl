import {
    explicitLocalePath,
    localizedPath,
} from '@minomarkt/shared/locale-path';
import type { Dish, Menu } from '@minomarkt/shared/shapes/catalogue';
import {
    DEFAULT_LOCALE,
    directionOf,
    LANGUAGES,
    type Locale,
} from '@minomarkt/shared/values/locale';
import { messagesIn } from '@minomarkt/web/src/lib/i18n/messages/index';
import type { Page } from '@playwright/test';

import { onSite } from '../findability/look.ts';
import type { FoundMenu } from '../fixtures/found-menu.ts';
import type { FoundPages } from '../fixtures/found-pages.ts';
import { expect } from '../fixtures/shop.ts';
import {
    categoryPage,
    dishPage,
    packagePage,
    TERM_FOLDERS,
    termPage,
} from '../menu/shop-data.ts';
import {
    readAllPages,
    type ShownPage,
} from '../pages-of-the-site/page-addresses.ts';

const OK = 200;

export async function readKindsOfPage(
    menu: FoundMenu,
    pages: FoundPages,
): Promise<readonly ShownPage[]> {
    const { categories, dishes, terms } = await menu.read();
    const kinds = Object.values(
        Object.groupBy(terms, ({ kind }) => kind),
    ).flatMap(([term]) => term ?? []);
    const [tag] = dishes.flatMap(({ tags }) => tags);
    const [category] = categories;
    return [
        ...(await readAllPages(pages)),
        ...[
            dishPage(await menu.dish()),
            packagePage(await menu.package()),
            ...(category ? [categoryPage(category)] : []),
            ...(tag ? [`/kenmerk/${tag.address}/`] : []),
            ...kinds.map(termPage),
        ].map((address) => ({ address, name: address, status: OK })),
    ];
}

function itemsIn(
    { categories, dishes, packages, terms }: Menu,
    folder: string,
): readonly { readonly address: string; readonly id: string }[] {
    switch (folder) {
        case 'pakketten': {
            return packages;
        }
        case 'gerecht': {
            return dishes;
        }
        case 'categorie': {
            return categories;
        }
        case 'kenmerk': {
            return dishes.flatMap(({ tags }) => tags);
        }
        default: {
            return terms.filter(({ kind }) => TERM_FOLDERS[kind] === folder);
        }
    }
}

export function pageIn(menu: Menu, address: string, locale: Locale): string {
    const [, folder = '', word = ''] = address.split('/');
    const item = itemsIn(menu, folder).find((one) => one.address === word);
    const own = item && menu.addresses?.current[item.id]?.[locale];
    return localizedPath(
        own === undefined ? address : `/${folder}/${own}/`,
        locale,
    );
}

async function addressIn(
    page: Page,
    locale: Locale,
    address: string,
): Promise<string> {
    if (locale === DEFAULT_LOCALE) {
        return onSite(explicitLocalePath(address, locale));
    }
    const answer = await page.request.get(onSite(address));
    const link = new RegExp(
        `<link[^>]*hreflang="${locale}"[^>]*href="([^"]+)"`,
        'i',
    ).exec(await answer.text());
    return link?.[1] === undefined
        ? onSite(explicitLocalePath(address, locale))
        : onSite(new URL(link[1]).pathname);
}

export async function openIn(
    page: Page,
    locale: Locale,
    address: string,
): Promise<number> {
    const answer = await page.goto(await addressIn(page, locale, address));
    await isIn(page, locale);
    return answer?.status() ?? 0;
}

export async function isIn(page: Page, locale: Locale): Promise<void> {
    const document = page.locator('html');
    await expect(document).toHaveAttribute('lang', locale);
    await expect(document).toHaveAttribute('dir', directionOf(locale));
}

export async function chooseLanguage(
    page: Page,
    from: Locale,
    to: Locale,
): Promise<void> {
    const footer = page.getByRole('contentinfo');
    await footer
        .getByRole('button', { name: LANGUAGES[from].name })
        .press('Enter');
    await footer
        .getByRole('list', { name: messagesIn(from).frame.language.title })
        .getByRole('link', { exact: true, name: LANGUAGES[to].name })
        .press('Enter');
}

export async function putInCart(
    page: Page,
    locale: Locale,
    dish: Dish,
): Promise<void> {
    const { amount, order } = messagesIn(locale).common;
    await openIn(page, locale, dishPage(dish));
    const more = page.getByRole('button', { exact: true, name: amount.more });
    await page
        .getByRole('main')
        .locator('form')
        .filter({ has: more })
        .first()
        .getByRole('button', { name: new RegExp(`^${order.action}`) })
        .click();
    await expect(page.locator('[data-sonner-toast]').first()).toBeVisible();
}

export async function hasWholeWords(page: Page): Promise<void> {
    const cut = await page.evaluate(() =>
        [
            ...document.querySelectorAll<HTMLElement>(
                'button, [role=tab], a[data-slot=button], label',
            ),
        ]
            .filter(
                (part) =>
                    part.checkVisibility() &&
                    getComputedStyle(part).display !== 'inline' &&
                    part.clientWidth > 1 &&
                    part.scrollWidth > part.clientWidth + 1,
            )
            .map((part) => part.textContent.trim())
            .filter((text) => /\p{L}{2}/u.test(text)),
    );
    expect(cut, `words that do not fit on ${page.url()}`).toEqual([]);
}
