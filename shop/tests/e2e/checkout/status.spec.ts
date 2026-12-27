import {
    addDays,
    dayOf,
    momentOf,
} from '@minomarkt/shared/dates';
import type { ClockTime, Day } from '@minomarkt/shared/shapes/basics';
import type { Locator, Page } from '@playwright/test';

import { pickupDays } from '../../../infra/start-data/data/settings.ts';
import { expect, test } from '../fixtures/shop.ts';

const PAGES_WITH_STATUS = ['/producten/', '/contact/'];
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

function statusIn(place: Locator): Locator {
    return place.locator('p', { hasText: 'Eten afhalen:' }).first();
}

async function openAt(
    page: Page,
    address: string,
    day: Day,
    time: ClockTime,
): Promise<Locator> {
    await page.clock.setFixedTime(momentOf(day, time));
    await page.goto(address);
    return statusIn(page.getByRole('main'));
}

for (const address of PAGES_WITH_STATUS) {
    test(`${address} says whether pickup is open and until when to order`, async ({
        page,
    }) => {
        const day = ordinaryDay();
        const moments = [
            ['11:59', 'Vandaag open van 12:00 tot 21:00'],
            ['14:00', 'Nu open tot 21:00'],
            [
                '19:00',
                'Nu open tot 21:00. Vandaag afhalen? Bestel dan voor 20:15.',
            ],
            ['20:15', FOR_TOMORROW],
            ['21:00', FOR_TOMORROW],
        ] as const;
        for (const [time, text] of moments) {
            const status = await openAt(page, address, day, time);
            await expect(status).toHaveText(`Eten afhalen:${text}`);
        }
    });
}

test('the hint starts at 19:00 and not before', async ({ page }) => {
    const status = await openAt(
        page,
        '/producten/',
        ordinaryDay(),
        '18:59',
    );
    await expect(status).toHaveText('Eten afhalen:Nu open tot 21:00');
});

test('a closed day is named, also on the evening before', async ({ page }) => {
    const closed = inventedDay(true);
    const evening = addDays(closed, -1);
    await expect(
        await openAt(page, '/producten/', evening, '20:30'),
    ).toHaveText('Eten afhalen:Nu open tot 21:00');
    await expect(
        await openAt(page, '/producten/', evening, '21:00'),
    ).toHaveText('Eten afhalen:Nu gesloten');
    await expect(
        await openAt(page, '/producten/', closed, '14:00'),
    ).toHaveText('Eten afhalen:Vandaag gesloten');
});

test('the hint counts with the hours of a day with other hours', async ({
    page,
}) => {
    const shorter = inventedDay(false);
    await expect(
        await openAt(page, '/producten/', shorter, '13:59'),
    ).toHaveText('Eten afhalen:Vandaag open van 14:00 tot 18:00');
    await expect(
        await openAt(page, '/producten/', shorter, '16:00'),
    ).toHaveText(
        'Eten afhalen:Nu open tot 18:00. Vandaag afhalen? Bestel dan voor 17:15.',
    );
    await expect(
        await openAt(page, '/producten/', shorter, '17:15'),
    ).toHaveText(`Eten afhalen:${FOR_TOMORROW}`);
});

const MOMENTS_WITHOUT_HINT = [
    ['11:00', 'Vandaag open van 12:00 tot 21:00'],
    ['14:00', 'Nu open tot 21:00'],
    ['21:00', 'Morgen open van 12:00 tot 21:00'],
] as const;

test('the home page has the opening of now as a title', async ({ page }) => {
    const day = ordinaryDay();
    for (const [time, name] of MOMENTS_WITHOUT_HINT) {
        await openAt(page, '/', day, time);
        await expect(
            page.getByRole('main').getByRole('heading', { level: 2, name }),
        ).toHaveCount(1);
    }
});

test('the footer follows the clock too', async ({ page }) => {
    const day = ordinaryDay();
    const footer = statusIn(page.getByRole('contentinfo'));
    for (const [time, text] of MOMENTS_WITHOUT_HINT) {
        await openAt(page, PAGE_WITH_FOOTER, day, time);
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
    await page.goto('/producten/');
    const status = statusIn(page.getByRole('main'));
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
        await expect(
            await openAt(page, '/producten/', day, '11:59'),
        ).toContainText('Vandaag open van 12:00 tot 21:00');
        await expect(
            await openAt(page, '/producten/', day, '12:00'),
        ).toContainText('Nu open tot 21:00');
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
