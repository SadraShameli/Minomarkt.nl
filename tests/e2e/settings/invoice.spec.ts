import { CompanySettings } from '@minomarkt/shared/settings/company';
import { OrderState } from '@minomarkt/shared/values/order';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';

import { expect, makeOrder, test } from '../printing/printing.ts';
import { readGroup, saveGroup } from './settings-page.ts';

test('a company gets one invoice (scenario 19)', async ({
    ownerPage,
    staffPage,
    store,
}) => {
    const group = SettingGroup.Company;
    const { content } = await readGroup(ownerPage, group);
    const { vat } = CompanySettings.parse(content);
    if (!vat) {
        await saveGroup(ownerPage, group, { vat: 'NL000000000B01' });
    }
    try {
        const order = await makeOrder(store, staffPage, OrderState.PickedUp);
        const company = `Voorbeeld ${crypto.randomUUID().slice(0, 8)} B.V.`;
        const make = async (): Promise<void> => {
            await staffPage
                .getByRole('button', { name: 'Factuur maken…' })
                .click();
            const drawer = staffPage.getByRole('dialog');
            await drawer.getByLabel('Bedrijfsnaam').fill(company);
            await drawer
                .getByLabel('Straat en huisnummer')
                .fill('Voorbeeldweg 2');
            await drawer.getByLabel('Postcode').fill('1234 AB');
            await drawer.getByLabel('Plaats').fill('Voorbeeldstad');
            const save = drawer.getByRole('button', { name: 'Factuur maken' });
            await expect(async () => {
                if (await drawer.isVisible()) {
                    await save.click({ timeout: 1000 });
                }
                await expect(drawer).toBeHidden({ timeout: 2000 });
            }).toPass();
        };
        await staffPage.goto(`/app/orders/${order.id}`);
        await make();
        const invoices = staffPage
            .getByRole('listitem')
            .filter({ hasText: /FACTUUR-\d{4}-\d{5}/ });
        await expect(invoices.first()).toBeVisible();
        const number = await invoices.count();
        await make();
        await expect(invoices).toHaveCount(number);
    } finally {
        if (!vat) {
            await saveGroup(ownerPage, group, { vat });
        }
    }
});
