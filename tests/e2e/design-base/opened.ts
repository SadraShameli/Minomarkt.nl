import { expect, type Locator, type Page } from '@playwright/test';

import { loadMessages, openReady } from '../fixtures/ready.ts';
import { noticeOf } from '../measuring/visit.ts';

export const FRAME_PAGE = '/contact/';
const LIST_PAGE = '/producten/';
const PHONE_WIDTH = 801;
const UNKNOWN_WORD = 'qqzzxx';

function barOf(page: Page): Locator {
    return page.getByRole('banner');
}

function wordField(page: Page): Locator {
    return page
        .getByRole('main')
        .getByRole('searchbox')
        .filter({ visible: true })
        .first();
}

function messagesOf(page: Page): Locator {
    return page.locator('[data-sonner-toast][data-removed=false]');
}

export async function loseInternet(
    page: Page,
    address = '/kennisbank/',
): Promise<void> {
    await openReady(page, address);
    await loadMessages(page);
    await page.waitForLoadState('networkidle');
    await page.context().setOffline(true);
    if (!(await wordField(page).isVisible())) {
        await page
            .getByRole('main')
            .getByRole('button', { name: /^Zoek een/ })
            .filter({ visible: true })
            .click();
    }
    await wordField(page).fill(UNKNOWN_WORD);
}

export async function openFilters(page: Page): Promise<void> {
    await page.goto(LIST_PAGE);
    await page
        .getByRole('main')
        .getByRole('button', { name: /^Filters/ })
        .filter({ visible: true })
        .click();
    await expect(page.getByRole('dialog', { name: 'Filters' })).toBeVisible();
}

export const OPENED: Readonly<Record<string, (page: Page) => Promise<void>>> = {
    'a message': async (page) => {
        await loseInternet(page);
        await expect(messagesOf(page)).toHaveCount(1);
        await page.context().setOffline(false);
    },
    'a window': openFilters,
    'the cookie notice': async (page) => {
        await page.context().clearCookies();
        await page.goto(FRAME_PAGE);
        await expect(noticeOf(page)).toBeVisible();
    },
    'the menu': async (page) => {
        await page.goto(FRAME_PAGE);
        const isPhone = (page.viewportSize()?.width ?? 0) < PHONE_WIDTH;
        const opener = isPhone
            ? barOf(page).getByRole('button', { exact: true, name: 'Menu' })
            : barOf(page)
                  .getByRole('navigation', { name: 'Hoofdnavigatie' })
                  .getByRole('button')
                  .first();
        await opener.click();
        await expect(
            isPhone
                ? page.getByRole('dialog', { name: 'Menu' })
                : page.locator('[data-slot=navigation-menu-popup]').first(),
        ).toBeVisible();
    },
};
