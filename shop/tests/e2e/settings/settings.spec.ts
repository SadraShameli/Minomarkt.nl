import { addDays, dayOf } from '@minomarkt/shared/dates';
import type { ChosenTime } from '@minomarkt/shared/shapes/pickup';
import { Weekday } from '@minomarkt/shared/values/order';
import { Role } from '@minomarkt/shared/values/people';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';
import type { Page } from '@playwright/test';
import { z } from 'zod';

import { FlowTag } from '@minomarkt/tests/flows';
import { dashboard, readLog } from '../access/own-staff.ts';
import { expectAccessible } from '../fixtures/accessibility.ts';
import { expect, test } from '../fixtures/shop.ts';
import { openStore } from '../fixtures/store.ts';
import {
    confirmIn,
    expectSaved,
    ON_SITE_WITHIN_MS,
    openGroup,
    readGroup,
    save,
    saveGroup,
    sendConfirmed,
    signInAs,
    type SignedIn,
} from './settings-page.ts';

const CHANGED = [
    SettingGroup.Company,
    SettingGroup.Hours,
    SettingGroup.Pickup,
] as const;
const PLACE = 'Winkelcentrum of buurt';
const NEW_PHONE = '020 000 0091';
const WEEKDAYS = Object.values(Weekday);
const DAYS_AHEAD = 20;
const WithPlace = z.object({ address: z.object({ locality: z.string() }) });
const SECRET = 'verzonnen-geheim-van-een-test';

function weekdayIndex(day: string): number {
    return (new Date(`${day}T12:00:00Z`).getUTCDay() + 6) % WEEKDAYS.length;
}

function closingTime(page: Page, { day }: ChosenTime) {
    return page.getByLabel('Dicht', { exact: true }).nth(weekdayIndex(day));
}

test.describe('the settings of the shop', () => {
    let owner: SignedIn;
    let earlier: ReadonlyMap<
        SettingGroup,
        Readonly<Record<string, unknown>>
    >;

    test.beforeEach(async ({ newVisitor, request }) => {
        owner = await signInAs(Role.Owner, { newVisitor, request });
        earlier = new Map(
            await Promise.all(
                CHANGED.map(
                    async (group) =>
                        [
                            group,
                            (await readGroup(owner.page, group)).content,
                        ] as const,
                ),
            ),
        );
    });

    test.afterEach(async () => {
        for (const [group, before] of earlier) {
            const { content: now } = await readGroup(owner.page, group);
            const changed = Object.entries(before).filter(
                ([field, value]) =>
                    JSON.stringify(value) !== JSON.stringify(now[field]),
            );
            if (changed.length > 0) {
                await saveGroup(
                    owner.page,
                    group,
                    Object.fromEntries(changed),
                );
            }
        }
    });

    test('show every group with an explanation', async () => {
        const { page } = owner;
        await page.goto(dashboard('/app/settings/winkel'));
        for (const name of [
            'Bedrijfsgegevens',
            'Openingstijden',
            'Bestellen',
            'Sleutels van diensten',
        ]) {
            await expect(page.getByText(name, { exact: true })).toBeVisible();
        }
        await expectAccessible(page, { within: 'main' });
        await openGroup(page, SettingGroup.Company);
        const { address } = WithPlace.parse(
            earlier.get(SettingGroup.Company),
        );
        await expect(page.getByLabel(PLACE)).toHaveValue(address.locality);
        await expectAccessible(page, { within: 'main' });
    });

    test(
        'bring a new phone number to the site',
        { tag: FlowTag.EverydayChanges },
        async ({ page: site }) => {
            const { page } = owner;
            await openGroup(page, SettingGroup.Company);
            await page.getByLabel('Telefoon', { exact: true }).fill(NEW_PHONE);
            await save(page);
            await expectSaved(page);
            await expect(async () => {
                await site.goto('/over-ons/');
                await expect(
                    site
                        .getByRole('contentinfo')
                        .locator('a[href="tel:+31200000091"]'),
                ).toBeVisible({ timeout: 1000 });
            }).toPass({ timeout: ON_SITE_WITHIN_MS });
        },
    );

    test('refuse a closing time before the opening time', async () => {
        const { page } = owner;
        await openGroup(page, SettingGroup.Hours);
        const closes = page.getByLabel('Dicht', { exact: true }).first();
        await closes.fill('10:00');
        await save(page);
        await expect(
            page.getByText(
                'De sluitingstijd moet later zijn dan de openingstijd.',
            ),
        ).toBeVisible();
        await expect(closes).toHaveValue('10:00');
        const { content } = await readGroup(page, SettingGroup.Hours);
        expect(content).toEqual(earlier.get(SettingGroup.Hours));
    });

    test('name the orders outside new hours, which keep their time', async ({
        playwright,
    }) => {
        const { page } = owner;
        const store = await openStore(playwright);
        const cart = await store.fillCart();
        const placed = await store.tryToPlace(cart);
        expect(placed.ok()).toBe(true);
        const { number, orderId } = await placed.json();
        await openGroup(page, SettingGroup.Hours);
        await closingTime(page, cart.pickup).fill(cart.pickup.start);
        await save(page);
        await expect(page.getByRole('alertdialog')).toContainText(number);
        await confirmIn(page, 'Toch opslaan');
        await expectSaved(page);
        const other = await store.fillCart();
        await expect
            .poll(
                async () =>
                    (await store.freeTimes(other.cartId))
                        .filter(({ day }) => day === cart.pickup.day)
                        .at(-1)?.end,
                { timeout: ON_SITE_WITHIN_MS },
            )
            .toBe(cart.pickup.start);
        const order = await page.request.get(
            dashboard(`/admin/shop/orders/${orderId}`),
        );
        expect(await order.json()).toMatchObject({ pickup: cart.pickup });
        await store.close();
    });

    test('keep a limit inside its borders', async ({ playwright }) => {
        const { page } = owner;
        const store = await openStore(playwright);
        await openGroup(page, SettingGroup.Pickup);
        const days = page.getByLabel('Dagen vooruit');
        await days.fill('31');
        await save(page);
        await expect(
            page.getByText('Vul een getal in van 1 tot en met 30.'),
        ).toBeVisible();
        await days.fill('3');
        await save(page);
        await expectSaved(page);
        await expect
            .poll(async () => (await store.status()).daysAhead)
            .toBe(3);
        await store.close();
    });

    test('keep a key and never show it', async () => {
        const { page } = owner;
        await openGroup(page, SettingGroup.Keys);
        const key = page.getByLabel('Geheim voor berichten van Lettermint');
        await key.fill(SECRET);
        await save(page);
        await expectSaved(page);
        await page.reload();
        await expect(key).toHaveValue('');
        await expect(key).toHaveAccessibleDescription(/Ingesteld/);
        const answer = await page.request.get(
            dashboard(`/admin/shop/settings/${SettingGroup.Keys}`),
        );
        expect(await answer.text()).not.toContain(SECRET);
        expect(JSON.parse(await answer.text())).toMatchObject({
            keys: { lettermintSigningSecret: 'set' },
        });
    });

    test('warn the second of two owners', async ({ newVisitor, request }) => {
        const { page, person } = owner;
        const other = await signInAs(Role.Owner, { newVisitor, request });
        for (const { page: one } of [owner, other]) {
            await openGroup(one, SettingGroup.Company);
            await expect(one.getByLabel(PLACE)).toBeVisible();
        }
        await page.getByLabel(PLACE).fill('Verzonnen hof van de eerste');
        await save(page);
        await expectSaved(page);
        const typed = 'Verzonnen hof van de tweede';
        await other.page.getByLabel(PLACE).fill(typed);
        await save(other.page);
        await expect(
            other.page.getByText(
                `${person.name} heeft deze instellingen intussen aangepast`,
            ),
        ).toBeVisible();
        await expect(other.page.getByLabel(PLACE)).toHaveValue(typed);
        await other.page.getByRole('button', { name: 'Toch opslaan' }).click();
        await expectSaved(other.page);
        const { content } = await readGroup(page, SettingGroup.Company);
        expect(content).toMatchObject({ address: { locality: typed } });
    });

    test('put an earlier version back', async () => {
        const { page, person } = owner;
        for (const place of ['Verzonnen hof een', 'Verzonnen hof twee']) {
            await openGroup(page, SettingGroup.Company);
            await page.getByLabel(PLACE).fill(place);
            await save(page);
            await expectSaved(page);
        }
        await page.reload();
        await page.getByRole('button', { name: 'Eerdere versies' }).click();
        const versions = page.getByRole('dialog').getByRole('listitem');
        await expect(versions.first()).toContainText(person.name);
        const before = versions.nth(1);
        await before.getByRole('button', { name: 'Bekijken' }).click();
        await expect(before).toContainText(
            'Toen: Verzonnen hof een. Nu: Verzonnen hof twee.',
        );
        await before.getByRole('button', { name: 'Terugzetten' }).click();
        await expect(page.getByLabel(PLACE)).toHaveValue('Verzonnen hof een');
    });

    test(
        'give one day other hours and take them back',
        { tag: FlowTag.EverydayChanges },
        async ({ playwright }) => {
            const { page } = owner;
            const store = await openStore(playwright);
            const day = addDays(dayOf(new Date()), DAYS_AHEAD);
            const hoursOfDay = async () =>
                (await store.status()).otherDays.find((one) => one.day === day);
            await openGroup(page, SettingGroup.Pickup);
            try {
                await page.getByLabel('Datum').fill(day);
                await page.getByLabel('Gesloten').click();
                await page.getByLabel('Open', { exact: true }).fill('17:00');
                await page.getByLabel('Dicht', { exact: true }).fill('13:00');
                const add = page.getByRole('button', { name: 'Dag opslaan' });
                await add.click();
                await expect(
                    page.getByText(
                        'De sluitingstijd moet later zijn dan de openingstijd.',
                    ),
                ).toBeVisible();
                await page.getByLabel('Open', { exact: true }).fill('13:00');
                await page.getByLabel('Dicht', { exact: true }).fill('17:00');
                await add.click();
                const row = page
                    .getByRole('listitem')
                    .filter({ hasText: 'Open van 13:00 tot 17:00' });
                await expect(row).toBeVisible();
                await expect.poll(hoursOfDay).toMatchObject({
                    closed: false,
                    closes: '17:00',
                    opens: '13:00',
                });
                await row
                    .getByRole('button', { name: 'Gewone tijden terugzetten' })
                    .click();
                await expect.poll(hoursOfDay).toBeUndefined();
            } finally {
                if ((await hoursOfDay()) !== undefined) {
                    await sendConfirmed(
                        page,
                        `/admin/shop/pickup/days/${day}/hours`,
                        {
                            hours: null,
                            seen: { closes: '17:00', opens: '13:00' },
                        },
                    );
                }
                await store.close();
            }
        },
    );

    test('are closed for staff, and the log says so', async ({
        newVisitor,
        request,
    }) => {
        const { page, person } = await signInAs(Role.Staff, {
            newVisitor,
            request,
        });
        await openGroup(page, SettingGroup.Company);
        await expect(
            page.getByText('Alleen de eigenaar kan dit zien en aanpassen.'),
        ).toBeVisible();
        await expect(page.getByLabel(PLACE)).toHaveCount(0);
        await expect
            .poll(() => readLog(person))
            .toContainEqual({ action: 'settings.change', result: 'refused' });
    });
});
