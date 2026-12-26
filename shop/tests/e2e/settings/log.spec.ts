import { Role } from '@minomarkt/shared/values/people';
import type { Page } from '@playwright/test';

import {
    askQuestion,
    dashboard,
    doConfirmed,
    inDatabase,
} from '../access/own-staff.ts';
import { expect, test } from '../fixtures/shop.ts';
import { openStore } from '../fixtures/store.ts';
import { signInAs, type SignedIn } from './settings-page.ts';

const LOG = '/admin/shop/log';
const STAFF = '/admin/shop/staff';

function openLog(page: Page, question: Readonly<Record<string, string>>) {
    return page.goto(
        dashboard(
            `/app/settings/logboek?${new URLSearchParams(question)}`,
        ),
    );
}

test.describe('the log', () => {
    let owner: SignedIn;

    test.beforeEach(async ({ newVisitor, request }) => {
        owner = await signInAs(Role.Owner, { newVisitor, request });
    });

    test('says who cancelled an order', async ({ playwright }) => {
        const { page, person } = owner;
        const store = await openStore(playwright);
        const { number, orderId } = await store.order();
        await store.close();
        await doConfirmed(page, `/admin/shop/orders/${orderId}/cancel`, {
            reason: 'Verzonnen reden',
        });
        await openLog(page, {});
        await page.getByLabel('Bestelnummer').fill(number);
        const line = page
            .getByRole('row')
            .filter({ hasText: 'Bestelling geannuleerd' });
        await expect(line).toHaveCount(1);
        for (const text of [person.name, 'Dashboard', number, 'Gelukt']) {
            await expect(line).toContainText(text);
        }
        await line.getByRole('link', { name: `#${number}` }).click();
        await expect(page).toHaveURL(new RegExp(`/app/orders/${orderId}$`));
    });

    test('keeps what did not happen, and who saw personal data', async () => {
        const { page, person } = owner;
        const refused = await page.request.post(dashboard(STAFF), {
            data: { confirmation: 'verzonnen' },
        });
        expect(refused.ok()).toBe(false);
        const cancelled = await askQuestion(page, '/admin/shop/ordering', {
            on: false,
        });
        await page.request.post(
            dashboard('/admin/shop/confirmations/cancel'),
            { data: { code: cancelled.code } },
        );
        const late = await askQuestion(page, '/admin/shop/system/restart');
        await inDatabase(
            (sql) =>
                sql`update "confirmation" set "expires_at" = now() - interval '1 second' where "person" = ${person.id} and "used_at" is null`,
        );
        await page.request.post(dashboard('/admin/shop/system/restart'), {
            data: { confirmation: late.code },
        });
        await page.goto(dashboard('/app/settings/medewerkers'));
        await expect(page.getByText(person.email)).toBeVisible();

        for (const [result, action, shown] of [
            ['refused', 'Medewerker gewijzigd', 'Geweigerd'],
            [
                'cancelled',
                'Online bestellen aan- of uitgezet',
                'Geannuleerd',
            ],
            ['expired', 'Programma’s opnieuw gestart', 'Verlopen'],
            ['done', 'Klantgegevens bekeken', 'Gelukt'],
        ] as const) {
            await openLog(page, { person: person.id, result });
            const line = page.getByRole('row').filter({ hasText: action });
            await expect(line.first()).toContainText(shown);
        }
    });

    test('keeps the name of somebody who left', async ({
        newVisitor,
        request,
    }) => {
        const { page } = owner;
        const { page: theirs, person } = await signInAs(Role.Staff, {
            newVisitor,
            request,
        });
        await theirs.request.get(dashboard('/admin/shop/settings/company'));
        await doConfirmed(page, `${STAFF}/${person.id}`, {}, 'delete');
        await openLog(page, { person: person.id });
        const line = page
            .getByRole('row')
            .filter({ hasText: 'Instellingen gewijzigd' });
        await expect(line.first()).toContainText(person.name);
        await expect(line.first()).toContainText('Geweigerd');
    });

    test('goes along as a file with the same filters', async () => {
        const { page, person } = owner;
        await page.goto(dashboard('/app/settings/medewerkers'));
        await expect(page.getByText(person.email)).toBeVisible();
        await openLog(page, { person: person.id });
        const link = page.getByRole('link', { name: 'Downloaden' });
        const address = (await link.getAttribute('href')) ?? '';
        const file = await page.request.get(dashboard(address));
        expect(file.headers()['content-disposition']).toMatch(
            /filename="logboek-\d{4}-\d{2}-\d{2}\.csv"/,
        );
        const [, ...lines] = (await file.text()).trim().split(/\r?\n/);
        expect(lines.length).toBeGreaterThan(0);
        for (const line of lines) {
            expect(line).toContain(person.name);
        }
    });

    test('changes for nobody', async ({ newVisitor, request }) => {
        const { page, person } = owner;
        await page.goto(dashboard('/app/settings/medewerkers'));
        await expect(page.getByText(person.email)).toBeVisible();
        await openLog(page, { person: person.id });
        const main = page.getByRole('main');
        await expect(
            main.getByRole('button', { name: 'Details' }).first(),
        ).toBeVisible();
        await expect(
            main.getByRole('button', { name: /verwijder|wijzig|aanpas/i }),
        ).toHaveCount(0);
        for (const method of ['DELETE', 'PATCH', 'POST', 'PUT']) {
            const answer = await page.request.fetch(dashboard(LOG), {
                data: {},
                method,
            });
            expect([403, 404, 405], method).toContain(answer.status());
        }
        await expect(
            inDatabase(
                (sql) =>
                    sql`update "action_log" set "result" = 'done' where "person" = ${person.id}`,
            ),
        ).rejects.toThrow('stays unchanged for 7 years');
        await expect(
            inDatabase(
                (sql) =>
                    sql`delete from "action_log" where "person" = ${person.id}`,
            ),
        ).rejects.toThrow('stays unchanged for 7 years');

        const staff = await signInAs(Role.Staff, { newVisitor, request });
        await openLog(staff.page, {});
        await expect(
            staff.page.getByText(
                'Alleen de eigenaar kan dit zien en aanpassen.',
            ),
        ).toBeVisible();
    });
});
