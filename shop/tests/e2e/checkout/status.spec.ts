import { pickupDays } from '@minomarkt/infra/start-data/data/settings';
import { addDays, dayOf, momentOf } from '@minomarkt/shared/dates';
import type { ClockTime, Day } from '@minomarkt/shared/shapes/basics';
import type { Locator, Page } from '@playwright/test';

import { expect, test } from '../fixtures/shop.ts';

const ORDER_PAGE = '/producten/';
const OPENING = /^\s*(Morgen|Nu|Vandaag) /;
const PAGE_WITH_FOOTER = '/over-ons/';
const ORDINARY_DAYS_AHEAD = 2;
const MINUTE_MS = 60_000;
const FOR_TOMORROW = 'Afhalen van 12:00 tot 21:00. Bestel nu voor morgen.';

function inventedDay(isClosed: boolean): Day {
    const found = pickupDays.find((day) => day.isClosed === isClosed);
    if (found === undefined) {
        throw new Error('The invented data has no such day.');
    }
    return addDays(dayOf(new Date()), found.daysFromNow);
}

function ordinaryDay(): Day {
    return addDays(dayOf(new Date()), ORDINARY_DAYS_AHEAD);
}

function pickupIn(place: Locator): Locator {
    return place.locator('p', { hasText: 'Eten afhalen:' }).first();
}

function statusOf(page: Page): Locator {
    return page
        .getByRole('main')
        .locator('p')
        .filter({ hasText: OPENING })
        .first();
}

async function goAt(
    page: Page,
    address: string,
    day: Day,
    time: ClockTime,
): Promise<void> {
    await page.clock.setFixedTime(momentOf(day, time));
    await page.goto(address);
}

async function openAt(page: Page, day: Day, time: ClockTime): Promise<Locator> {
    await goAt(page, ORDER_PAGE, day, time);
    return statusOf(page);
}

test('the order page says until when to order', async ({ page }) => {
    const day = ordinaryDay();
    const moments = [
        ['11:59', 'Vandaag open van 12:00 tot 21:00'],
        ['14:00', 'Nu open tot 21:00'],
        ['19:00', 'Nu open tot 21:00. Vandaag afhalen? Bestel dan voor 20:15.'],
        ['20:15', FOR_TOMORROW],
        ['21:00', FOR_TOMORROW],
    ] as const;
    for (const [time, text] of moments) {
        await expect(await openAt(page, day, time)).toHaveText(text);
    }
});

test('home and contact give the hours without the hint', async ({ page }) => {
    const day = ordinaryDay();
    const main = page.getByRole('main');
    const moments = [
        ['14:00', 'Nu open tot 21:00'],
        ['19:00', 'Nu open tot 21:00'],
        ['21:00', 'Morgen open van 12:00 tot 21:00'],
    ] as const;
    for (const [time, text] of moments) {
        await goAt(page, '/contact/', day, time);
        await expect(pickupIn(main)).toHaveText(`Eten afhalen:${text}`);
        await goAt(page, '/', day, time);
        await expect(
            main.getByRole('heading', { exact: true, name: text }),
        ).toHaveCount(1);
    }
});

test('the hint starts at 19:00 and not before', async ({ page }) => {
    const status = await openAt(page, ordinaryDay(), '18:59');
    await expect(status).toHaveText('Nu open tot 21:00');
});

test('a closed day is named, also on the evening before', async ({ page }) => {
    const closed = inventedDay(true);
    const evening = addDays(closed, -1);
    await expect(await openAt(page, evening, '20:30')).toHaveText(
        'Nu open tot 21:00',
    );
    await expect(await openAt(page, evening, '21:00')).toHaveText(
        'Nu gesloten',
    );
    await expect(await openAt(page, closed, '14:00')).toHaveText(
        'Vandaag gesloten',
    );
});

test('the hint counts with the hours of a day with other hours', async ({
    page,
}) => {
    const shorter = inventedDay(false);
    await expect(await openAt(page, shorter, '13:59')).toHaveText(
        'Vandaag open van 14:00 tot 18:00',
    );
    await expect(await openAt(page, shorter, '16:00')).toHaveText(
        'Nu open tot 18:00. Vandaag afhalen? Bestel dan voor 17:15.',
    );
    await expect(await openAt(page, shorter, '17:15')).toHaveText(FOR_TOMORROW);
});

test('the footer follows the clock too', async ({ page }) => {
    const day = ordinaryDay();
    const footer = pickupIn(page.getByRole('contentinfo'));
    const moments = [
        ['11:00', 'Vandaag open van 12:00 tot 21:00'],
        ['14:00', 'Nu open tot 21:00'],
        ['21:00', 'Morgen open van 12:00 tot 21:00'],
    ] as const;
    for (const [time, text] of moments) {
        await goAt(page, PAGE_WITH_FOOTER, day, time);
        await expect(footer).toContainText(text);
    }
});

test('the text changes on an open page when the clock passes', async ({
    page,
}) => {
    const day = ordinaryDay();
    await page.clock.install({
        time: new Date(momentOf(day, '20:14').getTime() + MINUTE_MS / 2),
    });
    await page.goto(ORDER_PAGE);
    const status = statusOf(page);
    await expect(status).toContainText('Bestel dan voor 20:15.');
    await page.clock.fastForward(MINUTE_MS);
    await expect(status).toContainText('Bestel nu voor morgen.');
});

for (const [name, day] of [
    ['summer', '2031-03-30'],
    ['winter', '2031-10-26'],
] as const) {
    test(`opening keeps its time when ${name} time starts`, async ({
        page,
    }) => {
        await expect(await openAt(page, day, '11:59')).toContainText(
            'Vandaag open van 12:00 tot 21:00',
        );
        await expect(await openAt(page, day, '12:00')).toContainText(
            'Nu open tot 21:00',
        );
    });
}

test('contact gives pickup and the store each its own hours', async ({
    page,
}) => {
    await page.goto('/contact/');
    const table = page.getByRole('main').getByRole('table').first();
    const sunday = table.getByRole('row').filter({ hasText: 'Zondag' });
    await expect(sunday).toContainText('12:00–21:00');
    await expect(sunday).toContainText('10:00–19:00');
});
