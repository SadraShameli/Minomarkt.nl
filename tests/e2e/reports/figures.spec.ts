import { addDays, dayOf, momentOf } from '@minomarkt/shared/dates';
import { ProblemCode } from '@minomarkt/shared/problems';
import { OrderState } from '@minomarkt/shared/values/order';
import { ActionResult } from '@minomarkt/shared/values/staff-actions';
import type { Page, PlaywrightWorkerArgs } from '@playwright/test';

import { inDatabase } from '../access/own-staff.ts';
import { takeSteps } from '../customers/invented.ts';
import { expectAccessible } from '../fixtures/accessibility.ts';
import { readSetting } from '../fixtures/settings.ts';
import { expect, test } from '../fixtures/shop.ts';
import { openStore } from '../fixtures/store.ts';
import { refusalOf } from '../pages/catalogue.ts';
import {
    downloadText,
    figureOf,
    readOrder,
    readView,
    rowsOf,
} from './report-page.ts';

const FIGURES = '/admin/shop/figures';
const BACKGROUND_TIME = 90_000;
const CASH_IN = 'Contant ontvangen, na terugbetalingen';
const CASH_OPEN = 'Nog contant te ontvangen';

test('scenario 1: cash moves from open to received at pickup', async ({
    ownerPage,
    playwright,
    staffPage,
}) => {
    const store = await openStore(playwright);
    const { orderId } = await store.order();
    await store.close();
    await takeSteps(staffPage, orderId, [
        OrderState.Preparing,
        OrderState.Ready,
    ]);
    const { pickup, toCollectCents } = await readOrder(staffPage, orderId);
    expect(toCollectCents).toBeGreaterThan(0);
    const day = pickup?.day ?? '';
    const ofThatDay = `${FIGURES}?choice=own&from=${day}&to=${day}`;
    const before = await readView(ownerPage, ofThatDay);
    await takeSteps(staffPage, orderId, [OrderState.PickedUp]);
    const after = await readView(ownerPage, ofThatDay);
    const change = (title: string, label: string): number =>
        figureOf(after, title, label) - figureOf(before, title, label);
    expect(change('Contant', CASH_OPEN)).toBe(-toCollectCents);
    expect(change('Contant', CASH_IN)).toBe(toCollectCents);
    expect(change('Verkoop', 'Bestelwaarde')).toBe(0);
});

test('staff see today and only their own tabs', async ({ staffPage }) => {
    await staffPage.goto('/app/cijfers');
    await expect(
        staffPage.getByRole('heading', { name: 'Verkoopcijfers' }),
    ).toBeVisible();
    await expect(staffPage.getByRole('tab')).toHaveText([
        'Vandaag',
        'Statiegeld',
        'Voorbestellingen',
        'Beoordelingen',
    ]);
});

test('scenario 9: staff may not see last month in any way', async ({
    staffPage,
}) => {
    const month = 'choice=own&from=2026-01-01&to=2026-01-31';
    const refused = [
        `${FIGURES}?${month}`,
        `${FIGURES}/owner?kind=month`,
        `${FIGURES}/standard/sales?period=last_month`,
        `${FIGURES}/requests/points?days=30`,
        `${FIGURES}/requests/search-words?days=30`,
        `${FIGURES}/file?${month}&type=csv`,
        `${FIGURES}/file?report=orders&from=2026-01-01&to=2026-01-31&type=csv`,
        '/admin/shop/tax?from=2026-01-01&to=2026-01-31',
        '/admin/shop/tax/file?from=2026-01-01&to=2026-01-31&type=pdf',
        '/admin/shop/tax/mollie?from=2026-01-01&to=2026-01-31',
        '/admin/shop/tax/rates',
    ];
    const countRefused = (): Promise<number> =>
        inDatabase(async (sql) => {
            const rows = await sql<unknown[]>`select "id" from "action_log"
                where "result" = ${ActionResult.Refused}`;
            return rows.length;
        });
    const before = await countRefused();
    for (const address of refused) {
        const answer = await staffPage.request.get(address);
        expect(answer.ok(), address).toBe(false);
        expect((await refusalOf(answer)).code, address).toBe(
            ProblemCode.NotAllowed,
        );
    }
    expect(await countRefused()).toBe(before + refused.length);
});

async function sellYesterday(
    owner: Page,
    playwright: PlaywrightWorkerArgs['playwright'],
): Promise<void> {
    const store = await openStore(playwright);
    const { orderId } = await store.order();
    await store.close();
    await takeSteps(owner, orderId, [
        OrderState.Preparing,
        OrderState.Ready,
        OrderState.PickedUp,
    ]);
    const day = addDays(dayOf(new Date()), -1);
    await inDatabase(
        (sql) =>
            sql`update "pickup_booking" set "day" = ${day}, "starts_at" = ${momentOf(day, '16:00')} where "order_id" = ${orderId}`,
    );
}

test('the owner chooses a period with its comparison', async ({
    ownerPage,
    playwright,
}) => {
    await sellYesterday(ownerPage, playwright);
    await ownerPage.goto('/app/cijfers?tab=period');
    await expect(
        ownerPage.getByRole('heading', { name: 'Vergelijking' }),
    ).toBeVisible();
    await expect(ownerPage.getByText('De 7 dagen ervoor')).toBeVisible();
    await expectAccessible(ownerPage, { within: 'main' });
});

test('scenario 12: every file holds the amounts of the screen', async ({
    ownerPage,
    playwright,
}) => {
    await sellYesterday(ownerPage, playwright);
    await ownerPage.goto('/app/cijfers?tab=period&choice=30_days');
    await expect(
        ownerPage.getByRole('heading', { name: 'Verkoopcijfers' }),
    ).toBeVisible();
    const view = await readView(ownerPage, `${FIGURES}?choice=30_days`);
    const euros = figureOf(view, 'Verkoop', 'Bestelwaarde') / 100;
    expect(euros).toBeGreaterThan(0);
    const table = await downloadText(ownerPage, 'Tabel');
    expect(table.name).toMatch(/^mino-figures-period-.*\.csv$/);
    expect(table.text).toContain(
        `Bestelwaarde;${euros.toFixed(2).replace('.', ',')}`,
    );
    const pdf = await downloadText(ownerPage, 'PDF');
    expect(pdf.text.startsWith('%PDF-')).toBe(true);
    const image = await downloadText(ownerPage, 'Afbeelding');
    expect(image.text.slice(1, 4)).toBe('PNG');
});

test('scenario 14: a word without a result stands in the second list', async ({
    ownerPage,
    playwright,
}) => {
    const word = `verzonnen${Date.now().toString(36)}woord`;
    const store = await playwright.request.newContext({
        baseURL: readSetting('MEDUSA_URL'),
        extraHTTPHeaders: {
            'x-publishable-api-key': readSetting('MEDUSA_PUBLISHABLE_KEY'),
            'x-site-key': readSetting('SITE_KEY'),
        },
    });
    for (const searched of [word, word.toUpperCase()]) {
        const answer = await store.post('/store/shop/search/words', {
            data: { results: 0, word: searched },
        });
        expect(answer.ok()).toBe(true);
    }
    await store.dispose();
    const words = await readView(
        ownerPage,
        `${FIGURES}/requests/search-words?days=30`,
    );
    expect(rowsOf(words, 'Zonder resultaat')).toContainEqual([
        word,
        2,
        0,
        dayOf(new Date()),
    ]);
});

test('scenario 15: only the person who asked gets the file with all orders', async ({
    ownerPage,
    staffPage,
}) => {
    const year = new Date().getFullYear();
    await ownerPage.goto('/app/cijfers?tab=orders');
    const form = ownerPage
        .getByRole('heading', { name: 'Bestellingen downloaden' })
        .locator('..');
    await form.getByLabel('Van', { exact: true }).fill(`${year - 1}-01-01`);
    await form.getByLabel('Tot en met').fill(`${year}-12-31`);
    await form.getByRole('button', { name: 'Bestellingen downloaden' }).click();
    await expect(
        ownerPage.getByRole('button', { exact: true, name: 'Downloaden' }),
    ).toBeVisible({ timeout: BACKGROUND_TIME });
    const { text } = await downloadText(ownerPage, 'Downloaden');
    const isWhole = text.includes('Nummer;Geplaatst op');
    expect(isWhole, 'the file has its heading').toBe(true);
    const id = new URL(ownerPage.url()).searchParams.get('bestand');
    const address = `${FIGURES}/file?id=${id}&download=1`;
    expect((await ownerPage.request.get(address)).status()).toBe(200);
    expect((await staffPage.request.get(address)).status()).toBe(404);
    await inDatabase(
        (sql) => sql`update "report_file"
            set "ends_at" = now() - interval '1 second' where "id" = ${id}`,
    );
    expect((await ownerPage.request.get(address)).status()).toBe(404);
});
