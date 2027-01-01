import { addDays, dayOf, momentOf } from '@minomarkt/shared/dates';
import {
    clockTimeOf,
    minutesOf,
    type OpenHours,
    startTimes,
} from '@minomarkt/shared/pickup-steps';
import type { ClockTime, Day } from '@minomarkt/shared/shapes/basics';
import type { ShopStatus } from '@minomarkt/shared/shapes/pickup';
import { Weekday } from '@minomarkt/shared/values/order';
import type { Locator, Page } from '@playwright/test';

import { expect, test as base } from '../fixtures/shop.ts';
import { openStore } from '../fixtures/store.ts';
import { ONE_PROJECT } from '../menu/shop-data.ts';
import { changeHours, closeDay, reopenDay } from '../settings/settings-page.ts';

const ORDER_PAGE = '/producten/';
const OPENING = /^\s*(Afhalen|Morgen|Nu|Vandaag) /;
const FAR_AWAY = 50;
const DAYS_TO_LOOK_AT = 60;
const HINT_MINUTES = 75;
const MINUTE_MS = 60_000;
const SHORTER: OpenHours = { closes: '18:00', opens: '14:00' };
const REASON = 'Verzonnen sluiting';

interface OrdinaryDay extends OpenHours {
    readonly day: Day;
    readonly forTomorrow: string;
    readonly hintFrom: ClockTime;
    readonly lastOrder: ClockTime;
    readonly noon: ClockTime;
}

function hoursOn(
    { otherDays, pickupHours }: ShopStatus,
    day: Day,
): OpenHours | null {
    const weekday =
        Object.values(Weekday)[(momentOf(day, '12:00').getUTCDay() + 6) % 7];
    const { closed, closes, opens } = otherDays.find(
        (one) => one.day === day,
    ) ??
        pickupHours.find((one) => one.weekday === weekday) ?? {
            closed: true,
            closes: null,
            opens: null,
        };
    return closed || closes === null || opens === null
        ? null
        : { closes, opens };
}

function lastOrderOf(
    hours: OpenHours,
    { leadMinutes, slotMinutes }: ShopStatus,
): number {
    const last = startTimes(hours, slotMinutes).at(-1) ?? hours.opens;
    return minutesOf(last) - Math.max(1, leadMinutes);
}

function findOrdinaryDay(status: ShopStatus, from: number): OrdinaryDay {
    const today = dayOf(new Date());
    for (let ahead = from; ahead < from + DAYS_TO_LOOK_AT; ahead += 1) {
        const [before, hours, after] = [ahead - 1, ahead, ahead + 1].map(
            (days) => hoursOn(status, addDays(today, days)),
        );
        const isOrdinary =
            hours &&
            [before, after].every(
                (one) =>
                    one?.opens === hours.opens && one.closes === hours.closes,
            );
        if (isOrdinary) {
            const last = lastOrderOf(hours, status);
            return {
                ...hours,
                day: addDays(today, ahead),
                forTomorrow: `Afhalen van ${hours.opens} tot ${hours.closes}. Bestel nu voor morgen.`,
                hintFrom: clockTimeOf(last - HINT_MINUTES),
                lastOrder: clockTimeOf(last),
                noon: clockTimeOf(minutesOf(hours.opens) + 1),
            };
        }
    }
    throw new Error('No three days in a row have the same hours.');
}

function minuteBefore(time: ClockTime): ClockTime {
    return clockTimeOf(minutesOf(time) - 1);
}

const test = base.extend<{ ordinary: OrdinaryDay; status: ShopStatus }>({
    ordinary: async ({ status }, use) => {
        await use(findOrdinaryDay(status, 2));
    },
    status: async ({ playwright }, use) => {
        const store = await openStore(playwright);
        await use(await store.status());
        await store.close();
    },
});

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

test('the order page says until when to order', async ({ ordinary, page }) => {
    const { closes, day, forTomorrow, hintFrom, lastOrder, noon, opens } =
        ordinary;
    const moments = [
        [minuteBefore(opens), `Vandaag open van ${opens} tot ${closes}`],
        [noon, `Nu open tot ${closes}`],
        [minuteBefore(hintFrom), `Nu open tot ${closes}`],
        [
            hintFrom,
            `Nu open tot ${closes}. Vandaag afhalen? Bestel dan voor ${lastOrder}.`,
        ],
        [lastOrder, forTomorrow],
        [closes, forTomorrow],
    ] as const;
    for (const [time, text] of moments) {
        await expect(await openAt(page, day, time)).toHaveText(text);
    }
});

test('home and contact give the hours without the hint', async ({
    ordinary,
    page,
    pages,
}) => {
    const { closes, day, hintFrom, noon, opens } = ordinary;
    const { address } = await pages.withBlock('contact');
    const heights = new Set<number>();
    const main = page.getByRole('main');
    const moments = [
        [noon, `Nu open tot ${closes}`],
        [hintFrom, `Nu open tot ${closes}`],
        [closes, `Morgen open van ${opens} tot ${closes}`],
    ] as const;
    for (const [time, text] of moments) {
        await goAt(page, address, day, time);
        await expect(pickupIn(main)).toHaveText(`Eten afhalen:${text}`);
        await goAt(page, '/', day, time);
        const title = main.getByRole('heading', { exact: true, name: text });
        await expect(title).toHaveCount(1);
        heights.add(
            await title.evaluate(async (heading) => {
                await document.fonts.ready;
                const area = heading.parentElement;
                if (!area) {
                    throw new Error('Missing opening title area');
                }
                return area.offsetHeight;
            }),
        );
        expect(heights.size).toBe(1);
    }
});

test.describe('a day that differs', () => {
    test.beforeEach(({}, { project }) => {
        test.skip(
            project.name !== ONE_PROJECT,
            'The days belong to the whole shop, so one browser changes them.',
        );
        test.setTimeout(240_000);
    });

    test('a closed day is named, also on the evening before', async ({
        ownerPage,
        page,
        status,
    }) => {
        const { closes, day, noon, opens } = findOrdinaryDay(status, FAR_AWAY);
        const evening = addDays(day, -1);
        await closeDay(ownerPage, day, REASON);
        try {
            await expect(async () => {
                await expect(await openAt(page, day, noon)).toHaveText(
                    'Vandaag gesloten',
                );
            }).toPass();
            await expect(await openAt(page, evening, noon)).toHaveText(
                `Nu open tot ${closes}`,
            );
            await expect(await openAt(page, evening, closes)).toHaveText(
                'Nu gesloten',
            );
            await expect(
                await openAt(page, day, minuteBefore(opens)),
            ).toHaveText('Vandaag gesloten');
        } finally {
            await reopenDay(ownerPage, day);
        }
    });

    test('the hint counts with the hours of a day with other hours', async ({
        ownerPage,
        page,
        status,
    }) => {
        const { day, forTomorrow } = findOrdinaryDay(status, 2 * FAR_AWAY);
        const last = lastOrderOf(SHORTER, status);
        const lastOrder = clockTimeOf(last);
        await changeHours(ownerPage, day, { hours: SHORTER, seen: null });
        try {
            await expect(async () => {
                await expect(
                    await openAt(page, day, minuteBefore(SHORTER.opens)),
                ).toHaveText('Vandaag open van 14:00 tot 18:00');
            }).toPass();
            await expect(
                await openAt(page, day, clockTimeOf(last - HINT_MINUTES)),
            ).toHaveText(
                `Nu open tot 18:00. Vandaag afhalen? Bestel dan voor ${lastOrder}.`,
            );
            await expect(await openAt(page, day, lastOrder)).toHaveText(
                forTomorrow,
            );
        } finally {
            await changeHours(ownerPage, day, { hours: null, seen: SHORTER });
        }
    });
});

test('the footer follows the clock too', async ({ ordinary, page, pages }) => {
    const { closes, day, noon, opens } = ordinary;
    const { address } = await pages.chosen('about');
    const footer = pickupIn(page.getByRole('contentinfo'));
    const moments = [
        [minuteBefore(opens), `Vandaag open van ${opens} tot ${closes}`],
        [noon, `Nu open tot ${closes}`],
        [closes, `Morgen open van ${opens} tot ${closes}`],
    ] as const;
    for (const [time, text] of moments) {
        await goAt(page, address, day, time);
        await expect(footer).toContainText(text);
    }
});

test('the text changes on an open page when the clock passes', async ({
    ordinary,
    page,
}) => {
    const { day, lastOrder } = ordinary;
    await page.clock.install({
        time: new Date(momentOf(day, lastOrder).getTime() - MINUTE_MS / 2),
    });
    await page.goto(ORDER_PAGE);
    const status = statusOf(page);
    await expect(status).toContainText(`Bestel dan voor ${lastOrder}.`);
    await page.clock.fastForward(MINUTE_MS);
    await expect(status).toContainText('Bestel nu voor morgen.');
});

for (const [name, day] of [
    ['summer', '2031-03-30'],
    ['winter', '2031-10-26'],
] as const) {
    test(`opening keeps its time when ${name} time starts`, async ({
        page,
        status,
    }) => {
        const hours = hoursOn(status, day);
        test.skip(hours === null, 'The shop is closed on this weekday.');
        const { closes = '', opens = '' } = hours ?? {};
        await expect(
            await openAt(page, day, minuteBefore(opens)),
        ).toContainText(`Vandaag open van ${opens} tot ${closes}`);
        await expect(await openAt(page, day, opens)).toContainText(
            `Nu open tot ${closes}`,
        );
    });
}

test('contact gives every group its own hours', async ({
    page,
    pages,
    settings,
}) => {
    await page.goto((await pages.withBlock('contact')).address);
    const table = page.getByRole('main').getByRole('table').first();
    const sunday = table.getByRole('row').filter({ hasText: 'Zondag' });
    for (const { days } of settings.hours.groups) {
        const hours = days.find(({ day }) => day === Weekday.Sunday);
        if (hours && !hours.closed) {
            await expect(sunday).toContainText(
                `${hours.opens}–${hours.closes}`,
            );
        }
    }
});
