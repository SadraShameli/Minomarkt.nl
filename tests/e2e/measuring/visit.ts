import type { Dish } from '@minomarkt/shared/shapes/catalogue';
import type { MessageKind } from '@minomarkt/shared/values/message-kinds';
import type { BrowserContext, Locator, Page } from '@playwright/test';

import { AccountPage } from '../account/account-page.ts';
import { CheckoutPage } from '../checkout/checkout-page.ts';
import type { KeptMessages } from '../fixtures/messages.ts';
import { openReady } from '../fixtures/ready.ts';
import { readSetting } from '../fixtures/settings.ts';
import { dishPage } from '../menu/shop-data.ts';
import { expect, type PretendServices } from './measuring-test.ts';

export const YEAR_SECONDS = 365 * 24 * 60 * 60;
const LATER_MS = 1500;
const LOOK_AGAIN_MS = 1000;
const OPENER = 'data-consent-open';

export interface Kinds {
    readonly marketing: boolean;
    readonly statistics: boolean;
}

export const EVERYTHING: Kinds = { marketing: true, statistics: true };
export const NOTHING: Kinds = { marketing: false, statistics: false };

export interface Visit {
    readonly dish: Dish;
    readonly messages: KeptMessages;
    readonly owner: Page;
    readonly page: Page;
    readonly services: PretendServices;
}

export function noticeOf(page: Page): Locator {
    return page.locator('[data-consent-notice]');
}

export function cardOf(page: Page): Locator {
    return noticeOf(page).locator('[data-current]');
}

export async function letTimePass(
    page: Page,
    services: PretendServices,
): Promise<void> {
    await page.clock.runFor(LATER_MS);
    await services.hearAll(page);
}

export async function knowsTheChoice(page: Page): Promise<void> {
    const card = cardOf(page);
    await expect(async () => {
        if (!(await card.isVisible())) {
            await page.evaluate((mark) => {
                const opener = document.createElement('button');
                opener.setAttribute(mark, '');
                document.body.append(opener);
                opener.click();
                opener.remove();
            }, OPENER);
        }
        await expect(card).toContainText('Je keuze', {
            timeout: LOOK_AGAIN_MS,
        });
    }).toPass();
    await press(card, 'Sluiten');
    await expect(noticeOf(page)).toHaveCount(0);
}

export async function chooseBefore(
    context: BrowserContext,
    { marketing, statistics }: Kinds,
): Promise<void> {
    const now = new Date().toISOString();
    const categories = [
        'functional',
        ...(statistics ? ['statistics'] : []),
        ...(marketing ? ['marketing'] : []),
    ];
    await context.addCookies([
        {
            name: 'mino_cookies',
            url: readSetting('SITE_ADDRESS'),
            value: encodeURIComponent(
                JSON.stringify({
                    categories,
                    consentId: crypto.randomUUID(),
                    consentTimestamp: now,
                    lastConsentTimestamp: now,
                    revision: 1,
                }),
            ),
        },
    ]);
}

export async function followLink(page: Page): Promise<void> {
    const { pathname } = new URL(page.url());
    const link = page
        .locator('main a[href^="/"], footer a[href^="/"]')
        .filter({ visible: true })
        .and(page.locator(`:not([href*="#"], [href="${pathname}"])`))
        .first();
    const address = (await link.getAttribute('href')) ?? '';
    await link.click();
    await expect(page).toHaveURL(address);
}

export async function press(place: Locator, name: string): Promise<void> {
    await place.getByRole('button', { exact: true, name }).press('Enter');
}

export async function chooseInNotice(
    page: Page,
    { marketing, statistics }: Kinds,
): Promise<void> {
    const card = cardOf(page);
    const answer = (isOn: boolean): Promise<void> =>
        press(card, isOn ? 'Aan' : 'Uit');
    await press(card, 'Kies per soort');
    await expect(card).toContainText('1 van 3');
    await press(card, 'Verder');
    await expect(card).toContainText('2 van 3');
    await answer(statistics);
    await expect(card).toContainText('3 van 3');
    await answer(marketing);
    await expect(noticeOf(page)).toHaveCount(0);
}

export async function cookieNames(context: BrowserContext): Promise<string[]> {
    const cookies = await context.cookies(readSetting('SITE_ADDRESS'));
    return cookies.map(({ name }) => name);
}

export async function showOpener(page: Page): Promise<Locator> {
    const opener = page.locator(`[${OPENER}]`).first();
    await page.evaluate(() => window.scrollTo({ top: window.innerHeight }));
    await expect(opener).toBeVisible();
    await opener.scrollIntoViewIfNeeded();
    return opener;
}

export async function addDish(
    page: Page,
    dish: Dish,
    pieces = 1,
): Promise<void> {
    await openReady(page, dishPage(dish));
    const more = page.getByRole('button', { name: 'Verhogen' });
    const form = page
        .getByRole('main')
        .locator('form')
        .filter({ has: more })
        .first();
    for (let piece = 1; piece < pieces; piece += 1) {
        await form.getByRole('button', { name: 'Verhogen' }).press('Enter');
    }
    await form.getByRole('button', { name: /^Bestellen/ }).click();
    await expect(
        page
            .getByText(/toegevoegd aan winkelmandje/)
            .filter({ visible: true })
            .first(),
    ).toBeVisible();
}

export async function fillCheckout(page: Page): Promise<Locator> {
    await page.goto('/afrekenen/');
    const main = page.getByRole('main');
    await main.getByLabel('Voornaam').fill('Verzonnen');
    await main.getByLabel('Telefoon').fill('020 000 0042');
    return main;
}

export async function openCheckout(page: Page, dish: Dish): Promise<Locator> {
    await addDish(page, dish);
    return fillCheckout(page);
}

export async function orderAndPayLater(
    page: Page,
    dish: Dish,
    email: string,
): Promise<void> {
    const main = await openCheckout(page, dish);
    await main.getByLabel('E-mailadres').fill(email);
    await new CheckoutPage(page).chooseAnyTime();
    await main.getByRole('radio', { name: 'Contant bij afhalen' }).click();
    await main.getByRole('checkbox', { name: /^Ik begrijp/ }).click();
    await main
        .getByRole('button', { name: 'Bestellen en betalen bij afhalen' })
        .click();
    await page.waitForURL(/\/afrekenen\/bestelling-ontvangen\//);
}

export async function makeAccount(
    { messages, page }: Pick<Visit, 'messages' | 'page'>,
    kind: MessageKind,
): Promise<void> {
    await new AccountPage(page, messages).makeAccount(kind);
}

export async function searchInHeader(page: Page, word: string): Promise<void> {
    await page
        .getByRole('banner')
        .getByRole('button', { exact: true, name: 'Zoeken' })
        .click();
    await page
        .getByRole('combobox', { name: 'Zoek een gerecht' })
        .pressSequentially(word);
}
