import { Role } from '@minomarkt/shared/values/people';
import { StaffAction } from '@minomarkt/shared/values/staff-actions';

import { dashboard, inDatabase } from '../access/own-staff.ts';
import { expect, test } from '../fixtures/shop.ts';
import { openStore } from '../fixtures/store.ts';
import { signInAs } from '../settings/settings-page.ts';
import { makeAccount, makeGuest } from './invented.ts';

const FIELD = 'Naam, e-mailadres of telefoonnummer';

test('scenario 1: staff find a guest by a part of the phone number', async ({
    newVisitor,
    playwright,
    request,
}) => {
    const store = await openStore(playwright);
    const { page, person } = await signInAs(Role.Staff, {
        newVisitor,
        request,
    });
    const guest = await makeGuest(page, store);
    await store.close();
    const digits = guest.phone.slice(-8);

    const asked: string[] = [];
    page.on('request', (sent) => {
        asked.push(sent.url());
    });
    await page.goto(dashboard('/app/klantgegevens'));
    await page.getByLabel(FIELD).fill(digits);
    await page.getByLabel(FIELD).press('Enter');
    const result = page.getByRole('listitem').filter({ hasText: guest.phone });
    await expect(result).toContainText('gast');
    await expect(result).toContainText('1 bestelling');
    await result.getByRole('button').press('Enter');

    await expect(
        page.getByRole('link', {
            exact: true,
            name: `#${guest.order.number}`,
        }),
    ).toBeVisible();
    await expect(
        page.getByRole('button', { name: 'Alle gegevens wissen…' }),
    ).toBeDisabled();
    expect([page.url(), ...asked].join(' ')).not.toContain(digits);
    const views = await inDatabase(
        (sql) =>
            sql<
                unknown[]
            >`select 1 from "action_log" where "person" = ${person.id} and "action" = ${StaffAction.PersonView} and "subject" = ${guest.order.orderId}`,
    );
    expect(views.length).toBeGreaterThan(0);
});

test('an account opens on its own page, with all its blocks', async ({
    newVisitor,
    request,
}) => {
    const account = await makeAccount();
    const { page } = await signInAs(Role.Staff, { newVisitor, request });
    await page.goto(dashboard('/app/klantgegevens'));
    await page.getByLabel(FIELD).fill(account.name);
    await page.getByRole('button', { exact: true, name: 'Zoeken' }).click();
    await page.getByRole('button', { name: account.name }).click();
    await expect(page).toHaveURL(new RegExp(`/customers/${account.id}$`));
    for (const title of [
        'Punten',
        'Bewaarde gerechten',
        'Allergenen',
        'Berichten',
        'Account',
    ]) {
        await expect(
            page.getByRole('heading', { exact: true, name: title }),
        ).toBeVisible();
    }
    for (const name of [
        'E-mailadres wijzigen',
        'Punten corrigeren…',
        'Wachtwoordlink sturen',
    ]) {
        await expect(page.getByRole('button', { name })).toHaveCount(0);
    }
});
