import { dayOf } from '@minomarkt/shared/dates';
import { OrderState } from '@minomarkt/shared/values/order';
import type { Page } from '@playwright/test';

import { inDatabase } from '../access/own-staff.ts';
import { expectAccessible } from '../fixtures/accessibility.ts';
import { dishOf } from '../menu/shop-data.ts';
import {
    type DeskOrder,
    euros,
    expect,
    linkTo,
    open,
    openOrder,
    section,
    test,
} from './desk.ts';

async function find(
    page: Page,
    question: Readonly<Record<string, string>>,
): Promise<void> {
    await open(page, `/orders?${new URLSearchParams(question)}`);
}

async function expectFound(page: Page, order: DeskOrder): Promise<void> {
    await expect(linkTo(page, order)).toBeVisible();
}

test('scenario 14: each filter finds the order, alone and together', async ({
    desk,
    staffPage,
}) => {
    const dish = dishOf('calzone-vuurtoren');
    const order = await desk.order({
        dishAddresses: [dish.address],
        hasEmail: true,
    });
    const { customer, number, pickup } = order;
    const { email, phone } = customer;
    const words = { words: phone };
    for (const question of [
        { words: number },
        { words: `#${number}` },
        words,
        { words: phone.replace('+31', '0') },
        { words: email ?? '' },
        { words: (email ?? '').slice(0, 16) },
        { ...words, dish: 'vuurtoren' },
        { ...words, orderedOn: dayOf(new Date()) },
        { ...words, pickupDay: pickup.day },
        { ...words, pickupTime: pickup.start },
        { ...words, state: OrderState.Received },
        { ...words, payState: 'to_pay' },
        {
            ...words,
            dish: 'vuurtoren',
            pickupDay: pickup.day,
            pickupTime: pickup.start,
            state: OrderState.Received,
        },
    ]) {
        await test.step(JSON.stringify(question), async () => {
            await find(staffPage, question);
            await expectFound(staffPage, order);
        });
    }
    for (const question of [
        { ...words, state: OrderState.Cancelled },
        { ...words, dish: 'limonade' },
        { ...words, payState: 'paid' },
    ]) {
        await test.step(`not ${JSON.stringify(question)}`, async () => {
            await find(staffPage, question);
            await expect(
                staffPage.getByText(/^Geen resultaten voor deze zoekterm\./),
            ).toBeVisible();
        });
    }
});

test('scenario 14: the newest order stands first, and the choice stays after going back', async ({
    desk,
    staffPage,
}) => {
    const first = await desk.order();
    const second = await desk.order();
    await find(staffPage, { words: 'Anna', state: OrderState.Received });
    await expectFound(staffPage, second);
    const numbers = (
        await staffPage
            .getByRole('link', { name: /^Bestelling #\d+ openen$/ })
            .allInnerTexts()
    ).map((text) => Number(text.replace('#', '')));
    expect(numbers.indexOf(Number(second.number))).toBeLessThan(
        numbers.indexOf(Number(first.number)),
    );
    await expectAccessible(staffPage, { within: 'main' });

    await linkTo(staffPage, second).click();
    await expect(section(staffPage, 'Status')).toBeVisible();
    await staffPage.goBack();
    await expect(
        staffPage.getByLabel('Naam, telefoon, e-mail of nummer'),
    ).toHaveValue('Anna');
    await expect(
        staffPage.getByRole('combobox', { name: 'Status' }),
    ).toHaveText('Ontvangen');
});

test('scenario 15: an order keeps name, price and VAT of a dish that is gone', async ({
    desk,
    staffPage,
}) => {
    const dish = dishOf('calzone-vuurtoren');
    const order = await desk.order({ dishAddresses: [dish.address] });
    const before = await desk.read(order);
    await inDatabase(
        (sql) => sql`
            update "order_line_item" set "product_id" = null, "variant_id" = null
            where "id" in (
                select "item_id" from "order_item"
                where "order_id" = ${order.orderId}
            )
        `,
    );
    await openOrder(staffPage, order);
    const amounts = section(staffPage, 'Gerechten en bedragen');
    await expect(
        amounts.getByRole('row').filter({ hasText: dish.name }),
    ).toContainText(euros(before.amounts.total.netCents));
    await expect(amounts).toContainText('Btw 9%');
    expect((await desk.read(order)).amounts).toEqual(before.amounts);
});
