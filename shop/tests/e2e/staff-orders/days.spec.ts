import { addDays, dayOf, momentOf } from '@minomarkt/shared/dates';
import type { Day } from '@minomarkt/shared/shapes/basics';
import { AttentionKind } from '@minomarkt/shared/values/order';
import type { Locator, Page } from '@playwright/test';

import { pickupDays } from '../../../infra/start-data/data/settings.ts';
import { heldByUnitTests } from '../account/unit-tests.ts';
import {
    agree,
    chooseInMenu,
    expect,
    open,
    openOrder,
    question,
    test,
    withTimeAfter,
} from './desk.ts';

const PLACES_PER_TIME = 5;
const FAR_AWAY = 40;
const REASON = 'Verzonnen feest';

heldByUnitTests([
    {
        file: 'apps/medusa/tests/admin/routes/afhalen/affected-orders.test.tsx',
        scenario: 'scenario 11, a day that is always closed,',
        title: 'says when the ordinary hours are closed as well',
    },
]);

function dayInWords(day: Day): string {
    return new Intl.DateTimeFormat('nl-NL', {
        day: 'numeric',
        month: 'long',
        timeZone: 'Europe/Amsterdam',
        weekday: 'long',
        year: 'numeric',
    }).format(momentOf(day, '12:00'));
}

function cardOfDay(page: Page, day: Day): Locator {
    return page
        .getByRole('heading', { exact: true, level: 2, name: dayInWords(day) })
        .locator('xpath=ancestor::div[3]');
}

test('scenario 9: a move shows both times, and a full time asks twice', async ({
    desk,
    ownerPage,
}) => {
    const order = await desk.order({ chooseTime: withTimeAfter });
    const { day, end, start } = order.pickup;
    await desk.fillTime(day, end, PLACES_PER_TIME);
    await openOrder(ownerPage, order);
    await chooseInMenu(ownerPage, order, 'Afhaaltijd verzetten…');
    const drawer = ownerPage.getByRole('dialog');
    await expect(drawer.getByText(/^Nu: /)).toContainText(start);
    await drawer
        .getByRole('radio', { name: new RegExp(`^${end}–.*vol$`) })
        .click();
    await expect(drawer.getByText(/^Nieuw: /)).toContainText(end);
    await expect(drawer).toContainText(
        'De klant krijgt geen automatisch bericht.',
    );
    await drawer.getByRole('button', { name: 'Verzetten' }).click();
    await expect(question(ownerPage)).toContainText(`${start}–${end}`);
    await agree(ownerPage, 'Verzetten');
    await expect(question(ownerPage)).toContainText(
        `Alle ${PLACES_PER_TIME} plaatsen zijn bezet. Toch inplannen?`,
    );
    expect((await desk.read(order)).pickup?.start).toBe(start);
    await agree(ownerPage, 'Verzetten');
    await expect(
        ownerPage.getByText(/^De afhaaltijd is verzet\./),
    ).toBeVisible();
    const after = await desk.read(order);
    expect(after.pickup?.start).toBe(end);
    expect(after.attention.map(({ kind }) => kind)).toContain(
        AttentionKind.OverTheLimit,
    );
});

test('scenario 10: staff read the planned days and why they differ', async ({
    staffPage,
    desk,
}) => {
    const closed = pickupDays.find(({ isClosed }) => isClosed);
    const shorter = pickupDays.find(({ isClosed }) => !isClosed);
    const { otherDays } = await desk.store.status();
    await open(staffPage, '/afhalen?tab=days');
    const closedDay = otherDays.find((one) => one.closed && one.opens === null);
    const shorterDay = otherDays.find(({ opens }) => opens === shorter?.opens);
    if (closedDay === undefined || shorterDay === undefined) {
        throw new Error(
            'The planned days of the start data are over. Load fresh start data.',
        );
    }
    await expect(
        staffPage.getByText(closed?.reason ?? '', { exact: true }),
    ).toBeVisible();
    await expect(cardOfDay(staffPage, shorterDay.day)).toContainText(
        `Afhalen van ${shorter?.opens} tot ${shorter?.closes}`,
    );
    await expect(cardOfDay(staffPage, shorterDay.day)).toContainText(
        'Andere uren dan normaal',
    );
    await expect(
        staffPage
            .getByText(/^\d{2}:\d{2}–\d{2}:\d{2} · .*plaatsen vrij$/)
            .first(),
    ).toBeVisible();
    for (const name of ['Dag sluiten…', 'Heropenen…']) {
        await expect(staffPage.getByRole('button', { name })).toHaveCount(0);
    }
});

test('scenarios 10 and 11: a day closes with its orders and opens again', async ({
    desk,
    ownerPage,
}) => {
    const day = addDays(dayOf(new Date()), FAR_AWAY);
    const order = await desk.order();
    await desk.pickUpAt(order, momentOf(day, '18:00'));

    await open(ownerPage, '/afhalen?tab=days');
    await ownerPage
        .getByRole('button', { name: 'Een andere dag sluiten…' })
        .click();
    const drawer = ownerPage.getByRole('dialog');
    await drawer.getByLabel('Dag').fill(day);
    await drawer.getByLabel('Reden').fill(REASON);
    await expect(drawer.getByLabel('Reden')).toHaveAttribute(
        'maxlength',
        '120',
    );
    await drawer.getByRole('button', { name: 'Dag sluiten…' }).click();
    await expect(question(ownerPage)).toContainText(`#${order.number}`);
    await expect(question(ownerPage)).toContainText(REASON);
    await agree(ownerPage, 'Ja, sluit deze dag');
    await expect(
        ownerPage.getByText('De dag is gesloten voor afhalen.'),
    ).toBeVisible();

    const { otherDays } = await desk.store.status();
    expect(otherDays.find((one) => one.day === day)?.closed).toBe(true);
    expect((await desk.read(order)).pickup?.day).toBe(day);
    const card = cardOfDay(ownerPage, day);
    await expect(card).toContainText(`${REASON} · door Eva Eigenaar`);
    const affected = card
        .getByRole('listitem')
        .filter({ hasText: `#${order.number}` });
    await expect(affected).toContainText(order.customer.phone);
    await expect(
        affected.getByRole('button', { name: 'Verzetten' }),
    ).toBeVisible();
    await affected.getByRole('button', { name: 'Klant ingelicht' }).click();
    await expect(affected).toContainText('Klant weet het');

    await card.getByRole('button', { name: 'Heropenen…' }).click();
    await expect(question(ownerPage)).toContainText('van 12:00 tot 21:00');
    await agree(ownerPage, 'Ja, heropen deze dag');
    await expect(
        ownerPage.getByText('De sluiting is opgeheven.'),
    ).toBeVisible();
    const after = (await desk.store.status()).otherDays;
    expect(after.some((one) => one.day === day && one.closed)).toBe(false);
});
