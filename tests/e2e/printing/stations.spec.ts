import { forgetSharedLimits } from '../fixtures/limits.ts';
import { expect, test } from './printing.ts';

test('the owner pairs a station, sees its key once and withdraws it (scenarios 13 and 14)', async ({
    ownerPage,
    station: other,
}) => {
    const name = `Proefprinter ${crypto.randomUUID().slice(0, 8)}`;
    await ownerPage.goto('/app/bonnen');
    const pair = ownerPage.getByRole('button', {
        name: 'Printer koppelen',
    });
    await forgetSharedLimits();
    await pair.click();
    const drawer = ownerPage.getByRole('dialog');
    await drawer.getByLabel('Naam van deze printer').fill(name);
    await drawer.getByRole('button', { name: 'Printer koppelen' }).click();
    await ownerPage
        .getByRole('alertdialog')
        .getByRole('button', { name: 'Printer koppelen' })
        .click();
    const key = drawer.getByLabel(/Kopieer deze sleutel nu/);
    await expect(key).toHaveAttribute('type', 'password');
    await drawer.getByRole('button', { name: 'Sleutel tonen' }).click();
    await expect(key).toHaveValue(/^[a-f0-9]{64}$/);
    const secret = await key.inputValue();
    await drawer.getByRole('button', { name: 'Sluiten' }).click();
    const question = ownerPage.getByRole('alertdialog');
    await question.getByRole('button', { name: 'Hier blijven' }).click();
    await expect(key).toHaveValue(secret);
    await drawer.getByRole('button', { name: 'Sluiten' }).click();
    await question.getByRole('button', { name: 'Sluiten' }).click();
    await pair.click();
    await expect(drawer.getByLabel('Naam van deze printer')).toBeVisible();
    expect(await ownerPage.content()).not.toContain(secret);
    await drawer.getByRole('button', { name: 'Sluiten' }).click();

    const station = ownerPage.getByRole('listitem').filter({ hasText: name });
    await expect(station).toContainText('Printer niet verbonden');
    await forgetSharedLimits();
    await station.getByRole('button', { name: 'Koppeling intrekken' }).click();
    await ownerPage
        .getByRole('alertdialog')
        .getByRole('button', { name: 'Koppeling intrekken' })
        .click();
    await expect(station).toBeHidden();
    await expect(
        ownerPage.getByRole('listitem').filter({ hasText: other.name }),
    ).toBeVisible();
});

test('another paper clears the default station (scenario 15)', async ({
    ownerPage,
    station,
}) => {
    await ownerPage.goto('/app/bonnen');
    const chosen = ownerPage.getByLabel('Vaste printer');
    await expect(chosen).toContainText(station.name);
    await ownerPage.getByLabel('Bonformaat', { exact: true }).click();
    await ownerPage.getByRole('option', { name: 'A4' }).click();
    await expect(chosen).toContainText('Geen printer');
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
    for (const name of ['Printer koppelen', 'Koppeling intrekken']) {
        await expect(staffPage.getByRole('button', { name })).toHaveCount(0);
    }
    await expect(staffPage.getByText('Printerinstellingen')).toHaveCount(0);
    const refused = await staffPage.request.post(
        '/admin/shop/printing/stations',
        { data: { name: 'Stiekem', paper: 'thermal' } },
    );
    expect(refused.status()).toBe(403);
});
