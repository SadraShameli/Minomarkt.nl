import { ShopMode } from '@minomarkt/shared/mode';
import { MessageKind } from '@minomarkt/shared/values/message-kinds';
import type { BrowserContext, Page } from '@playwright/test';

import { inventEmail } from '../account/account-page.ts';
import { test as realTest } from '../fixtures/shop.ts';
import { expect, test } from './measuring-test.ts';
import {
    chooseBefore,
    chooseInNotice,
    EVERYTHING,
    letTimePass,
    makeAccount,
    openCheckout,
    orderAndPayLater,
    searchInHeader,
} from './visit.ts';

const COOKIE_PAGE = '/cookiebeleid/';
const MOLLIE_FRAME = 'iframe[src*="mollie.com"]';
const CARD_FIELDS = 4;
const CARD_NUMBER = '4543474002249996';
const CHECKED_WITHIN_MS = 1500;
const ALWAYS_MET = [
    '__Host-mino_cart',
    '__Host-mino_customer',
    '_ga',
    '_clck',
    '_clsk',
    'mino_cart_size',
    'mino_cookies',
    'mino_show_map',
    'mino_origin',
] as const;

async function readList(page: Page): Promise<RegExp[]> {
    await page.goto(COOKIE_PAGE);
    const services = page.locator('[data-fold]');
    await expect(services.first()).toBeVisible();
    for (const service of await services.all()) {
        const opener = service.getByRole('button').first();
        await opener.press('Enter');
        await expect(opener).toHaveAttribute('aria-expanded', 'true');
    }
    const names = await services
        .getByRole('rowheader')
        .evaluateAll((cells) => cells.map(({ textContent }) => textContent));
    expect(names.length).toBeGreaterThan(0);
    return names.map((name) => {
        const known = RegExp.escape(name.trim());
        return new RegExp(`^${known.replace(/\\\*$/, '.*')}$`);
    });
}

async function readStored(
    context: BrowserContext,
    page: Page,
): Promise<string[]> {
    const cookies = await context.cookies();
    const values = await page.evaluate(() => [
        ...Object.keys(window.localStorage),
        ...Object.keys(window.sessionStorage),
    ]);
    return [...cookies.map(({ name }) => name), ...values];
}

function withoutLine(
    stored: Iterable<string>,
    list: readonly RegExp[],
): string[] {
    return [...stored].filter((name) =>
        list.every((known) => !known.test(name)),
    );
}

test('a visit through the whole shop stores only what is in the list', async ({
    context,
    menu,
    messages,
    page,
    services,
}) => {
    test.setTimeout(240_000);
    await page.clock.install();
    const met = new Set<string>();
    const note = async (): Promise<void> => {
        await letTimePass(page, services);
        for (const name of await readStored(context, page)) {
            met.add(name);
        }
    };
    const list = await readList(page);

    await page.goto('/winkel/');
    await page
        .getByRole('main')
        .getByRole('button', { name: 'Kaart tonen' })
        .press('Enter');
    await note();
    await page.goto('/over-ons/');
    await chooseInNotice(page, EVERYTHING);
    await expect.poll(() => services.recordings).toBeGreaterThan(0);
    await note();
    await searchInHeader(page, 'burger');
    await page.getByRole('option', { name: services.found.name }).click();
    await note();
    await makeAccount({ messages, page }, MessageKind.SignInLinkNew);
    await note();
    await page.goto('/menu-tv/');
    await note();
    await openCheckout(page, await menu.dish());
    await note();

    expect(withoutLine(met, list)).toEqual([]);
    expect([...met]).toEqual(expect.arrayContaining([...ALWAYS_MET]));
});

test('an order of a guest stores only what is in the list', async ({
    context,
    menu,
    page,
    services,
}) => {
    test.slow();
    await page.clock.install();
    const list = await readList(page);
    await chooseBefore(context, EVERYTHING);
    await orderAndPayLater(page, await menu.dish(), inventEmail());
    await letTimePass(page, services);
    expect(services.hits.length).toBeGreaterThan(0);
    expect(withoutLine(await readStored(context, page), list)).toEqual([]);
});

realTest(
    "Mollie's card fields store nothing",
    async ({ context, menu, page }) => {
        realTest.skip(
            process.env.SHOP_MODE !== ShopMode.Test,
            'Only a shop in test mode loads the card fields of the real Mollie.',
        );
        realTest.slow();
        await page.clock.install();
        const main = await openCheckout(page, await menu.dish());
        const before = await readStored(context, page);
        await main.getByRole('radio', { exact: true, name: 'Kaart' }).click();
        const fields = page.locator(MOLLIE_FRAME).locator('visible=true');
        await expect(fields).toHaveCount(CARD_FIELDS);
        for (const field of await fields.all()) {
            await field
                .contentFrame()
                .getByRole('textbox')
                .first()
                .pressSequentially(CARD_NUMBER);
        }
        await page.clock.runFor(CHECKED_WITHIN_MS);
        const after = await readStored(context, page);
        expect(after.toSorted()).toEqual(before.toSorted());
        for (const frame of page.frames()) {
            if (!new URL(frame.url(), page.url()).host.endsWith('mollie.com')) {
                continue;
            }
            const kept = await frame.evaluate(() => [
                document.cookie,
                ...Object.keys(window.localStorage),
                ...Object.keys(window.sessionStorage),
            ]);
            expect(kept.filter(Boolean), frame.url()).toEqual([]);
        }
    },
);
