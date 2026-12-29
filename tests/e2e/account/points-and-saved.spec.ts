import { MessageKind } from '@minomarkt/shared/values/message-kinds';
import type { Locator, Page } from '@playwright/test';

import { dishPage } from '../menu/shop-data.ts';
import { addEarlierOrders, expect, test } from './customer-orders.ts';

const POINTS = '/account/loyaliteit/';
const SAVED = '/account/verlanglijst/';
const HEART = /^Bewaar .+ in verlanglijst$/;
const NOT_A_POINT = /[^\d–]/g;

async function pointsIn(row: Locator): Promise<number> {
    const text = await row.getByRole('cell').last().innerText();
    return Number(text.replaceAll(NOT_A_POINT, '').replace('–', '-'));
}

function heartOf(place: Locator): Locator {
    return place.getByRole('button', { name: HEART });
}

function tiles(page: Page): Locator {
    return page
        .getByRole('main')
        .locator('[data-saved-tile]:not([data-leaving])');
}

test('7.1 balance, value, goal and history agree', async ({
    account,
    orders,
    page,
}) => {
    const email = await account.makeAccount(MessageKind.SignInLinkNew);
    await account.open(POINTS);
    await expect(
        page.getByText('Je hebt nog geen punten gespaard.'),
    ).toBeVisible();

    const pickedUp = await orders.place(email);
    await orders.place(email);
    await orders.pickUp(pickedUp);
    await addEarlierOrders(page, 2);
    await account.open(POINTS);

    const rows = page.getByRole('row');
    const pending = rows.filter({ hasText: 'Bijgeschreven na afhalen' });
    const earned = rows.filter({
        has: page.getByRole('rowheader', { name: 'Gespaard' }),
    });
    const total = rows.filter({
        has: page.getByRole('rowheader', { name: 'Saldo' }),
    });
    await expect(pending).toHaveCount(1);
    await expect(earned).toHaveCount(1);
    const balance = await pointsIn(earned);
    expect(balance).toBeGreaterThan(0);
    expect(await pointsIn(pending)).toBe(balance);
    expect(await pointsIn(total)).toBe(balance);
    await expect(
        page.getByRole('heading', { level: 1, name: `${balance} punten` }),
    ).toBeVisible();

    const main = page.getByRole('main');
    const [, worth = ''] =
        /Waarde\s+(€\s*\d+,\d{2})/.exec(await main.innerText()) ?? [];
    expect(worth).not.toBe('');
    await expect(total).toContainText(worth);
    await expect(earned).toContainText(worth);
    const goal = page.getByRole('progressbar', {
        name: 'Voortgang naar je Mino Punten-korting',
    });
    await expect(goal).toHaveAttribute('aria-valuenow', String(balance));
    const target = Number(await goal.getAttribute('aria-valuemax'));
    await expect(main).toContainText(`Nog ${target - balance} punten tot`);

    await account.open();
    await expect(
        main.getByRole('link', { name: `${balance} Mino Punten` }),
    ).toBeVisible();
});

test('7.4 undo puts a removed dish back in its place', async ({
    account,
    menu,
    page,
}) => {
    await account.makeAccount(MessageKind.SignInLinkNew);
    await account.open(SAVED);
    await expect(
        page.getByRole('heading', { name: 'Je verlanglijst is nog leeg.' }),
    ).toBeVisible();
    for (const place of [0, 1, 2]) {
        await page.goto(dishPage(await menu.dish({ place })));
        const opening = page.locator('[data-slot=panels] > section');
        const saved = page.waitForResponse(
            (response) =>
                response.request().headers()['next-action'] !== undefined,
        );
        await heartOf(opening.first()).click();
        await expect(heartOf(opening.first())).toHaveAttribute(
            'aria-pressed',
            'true',
        );
        await (await saved).finished();
    }
    await account.open(SAVED);
    const names = tiles(page).getByRole('heading');
    await expect(names).toHaveCount(3);
    const before = await names.allInnerTexts();
    await heartOf(tiles(page).nth(1)).focus();
    await page.keyboard.press('Enter');
    await expect(names).toHaveCount(2);
    await page
        .getByRole('button', { name: /ongedaan maken/i })
        .first()
        .click();
    await expect(names).toHaveText(before);
    await page.reload();
    await expect(names).toHaveText(before);
});
