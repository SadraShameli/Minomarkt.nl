import { randomUUID } from 'node:crypto';

import { expect, test } from './printing.ts';

test('the owner pairs a station, sees its key once and withdraws it (scenarios 13 and 14)', async ({
    ownerPage,
}) => {
    const name = `Proefprinter ${randomUUID().slice(0, 8)}`;
    await ownerPage.goto('/app/bonnen');
    const pair = ownerPage.getByRole('button', {
        name: 'Printerstation koppelen',
    });
    await pair.click();
    const drawer = ownerPage.getByRole('dialog');
    await drawer.getByLabel('Naam van dit printerstation').fill(name);
    await drawer
        .getByRole('button', { name: 'Printerstation koppelen' })
        .click();
    await ownerPage
        .getByRole('alertdialog')
        .getByRole('button', { name: 'Printerstation koppelen' })
        .click();
    const key = drawer.getByLabel(/Kopieer deze sleutel nu/);
    await expect(key).toHaveAttribute('type', 'password');
    await drawer.getByRole('button', { name: 'Sleutel tonen' }).click();
    await expect(key).toHaveValue(/^[a-f0-9]{64}$/);
    const secret = await key.inputValue();
    await drawer.getByRole('button', { name: 'Sluiten' }).click();
    await pair.click();
    await expect(
        drawer.getByLabel('Naam van dit printerstation'),
    ).toBeVisible();
    expect(await ownerPage.content()).not.toContain(secret);
    await drawer.getByRole('button', { name: 'Sluiten' }).click();

    const station = ownerPage.getByRole('listitem').filter({ hasText: name });
    await expect(station).toContainText('Connector offline');
    await station.getByRole('button', { name: 'Koppeling intrekken' }).click();
    await ownerPage
        .getByRole('alertdialog')
        .getByRole('button', { name: 'Koppeling intrekken' })
        .click();
    await expect(station).toBeHidden();
});

test('another paper clears the default station (scenario 15)', async ({
    ownerPage,
    station,
}) => {
    await ownerPage.goto('/app/bonnen');
    const chosen = ownerPage.getByLabel('Standaard printerstation');
    await expect(chosen).toContainText(station.name);
    await ownerPage.getByLabel('Bonformaat', { exact: true }).click();
    await ownerPage.getByRole('option', { name: 'A4' }).click();
    await expect(chosen).toContainText('Geen printerstation');
    await expect(
        ownerPage.getByRole('switch', {
            name: 'Nieuwe betaalde bestellingen automatisch vrijgeven',
        }),
    ).toBeDisabled();
});

test('staff see the stations without the buttons of the owner', async ({
    staffPage,
    station,
}) => {
    await staffPage.goto('/app/bonnen');
    await expect(staffPage.getByText(station.name).first()).toBeVisible();
    for (const name of ['Printerstation koppelen', 'Koppeling intrekken']) {
        await expect(staffPage.getByRole('button', { name })).toHaveCount(0);
    }
    await expect(staffPage.getByText('Printerinstellingen')).toHaveCount(0);
    const refused = await staffPage.request.post(
        '/admin/shop/printing/stations',
        { data: { name: 'Stiekem', paper: 'thermal' } },
    );
    expect(refused.status()).toBe(403);
});
