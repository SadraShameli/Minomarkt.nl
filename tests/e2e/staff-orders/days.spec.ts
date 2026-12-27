import { randomUUID } from 'node:crypto';

import { addDays, dayOf, momentOf } from '@minomarkt/shared/dates';
import type { Day } from '@minomarkt/shared/shapes/basics';
import { AttentionKind } from '@minomarkt/shared/values/order';
import { Role } from '@minomarkt/shared/values/people';
import type { Locator, Page } from '@playwright/test';

import { STAFF_NAMES } from '../fixtures/staff.ts';
import { changeHours, closeDay, reopenDay } from '../settings/settings-page.ts';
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

const FAR_AWAY = 40;
const CLOSED_IN_DAYS = 43;
const SHORTER_IN_DAYS = 45;
const SHORTER = { closes: '18:00', opens: '14:00' } as const;
const REASON = 'Verzonnen feest';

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
    settings,
}) => {
    const order = await desk.order({ chooseTime: withTimeAfter });
    const { day, end, start } = order.pickup;
    await desk.fillTime(day, end, settings.pickup.ordersPerSlot);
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
        `Alle ${settings.pickup.ordersPerSlot} plaatsen zijn bezet. Toch inplannen?`,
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
    desk,
    ownerPage,
    staffPage,
}) => {
    const today = dayOf(new Date());
    const closed = addDays(today, CLOSED_IN_DAYS);
    const shorter = addDays(today, SHORTER_IN_DAYS);
    const reason = `Verzonnen schoonmaak ${randomUUID().slice(0, 8)}`;
    const known = (await desk.store.status()).otherDays.map(({ day }) => day);
    expect(known).not.toContain(closed);
    expect(known).not.toContain(shorter);
    await closeDay(ownerPage, closed, reason);
    await changeHours(ownerPage, shorter, { hours: SHORTER, seen: null });
    try {
        await open(staffPage, '/afhalen?tab=days');
        await expect(
            staffPage.getByText(reason, { exact: true }),
        ).toBeVisible();
        await expect(cardOfDay(staffPage, shorter)).toContainText(
            `Afhalen van ${SHORTER.opens} tot ${SHORTER.closes}`,
        );
        await expect(cardOfDay(staffPage, shorter)).toContainText(
            'Andere uren dan normaal',
        );
        await expect(
            staffPage
                .getByText(/^\d{2}:\d{2}–\d{2}:\d{2} · .*plaatsen vrij$/)
                .first(),
        ).toBeVisible();
        for (const name of ['Dag sluiten…', 'Heropenen…']) {
            await expect(staffPage.getByRole('button', { name })).toHaveCount(
                0,
            );
        }
    } finally {
        await reopenDay(ownerPage, closed);
        await changeHours(ownerPage, shorter, { hours: null, seen: SHORTER });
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
    await expect(card).toContainText(
        `${REASON} · door ${STAFF_NAMES[Role.Owner]}`,
    );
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
    await expect(question(ownerPage)).toContainText(
        /van \d\d:\d\d tot \d\d:\d\d/,
    );
    await agree(ownerPage, 'Ja, heropen deze dag');
    await expect(
        ownerPage.getByText('De sluiting is opgeheven.'),
    ).toBeVisible();
    const after = (await desk.store.status()).otherDays;
    expect(after.some((one) => one.day === day && one.closed)).toBe(false);
});
