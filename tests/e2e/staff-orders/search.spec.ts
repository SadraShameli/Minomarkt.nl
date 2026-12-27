import { orders } from '@minomarkt/infra/start-data/data/orders';
import { dayOf } from '@minomarkt/shared/dates';
import { OrderState } from '@minomarkt/shared/values/order';
import type { Page } from '@playwright/test';

import { forgetDishOfOrder } from '../account/customer-rows.ts';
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

test('scenario 14: an order is found by the number a customer knows', async ({
    desk,
    staffPage,
}) => {
    const known = orders.find(({ givenNumber }) => givenNumber !== null);
    const number = String(known?.givenNumber);
    await find(staffPage, { words: number });
    await expect(linkTo(staffPage, { number })).toBeVisible();
    await expect(
        staffPage.getByRole('link', { name: /^Bestelling #\d+ openen$/ }),
    ).toHaveCount(1);
    await linkTo(staffPage, { number }).click();
    await expect(section(staffPage, 'Klant')).toContainText('Otto Verzonnen');
    expect((await desk.read({ orderId: number })).number).toBe(number);
});

test('scenario 15: an order keeps name, choices, price and VAT of a dish that is gone', async ({
    desk,
    staffPage,
}) => {
    const dish = dishOf('pizza-zonnewijzer');
    const { pickup } = await desk.store.fillCart();
    const orderId = await desk.enter({
        contact: {
            email: null,
            firstName: 'Femke',
            lastName: '',
            phone: '0612345678',
        },
        dishes: [
            {
                choices: await desk.choices(dish.address, ['Dik', 'Kaas']),
                dishId: await desk.dishId(dish.address),
                pieces: 1,
            },
        ],
        pickup,
        way: 'cash',
    });
    const before = await desk.read({ orderId });
    await forgetDishOfOrder(orderId, dish.address);
    await openOrder(staffPage, { orderId });
    const amounts = section(staffPage, 'Gerechten en bedragen');
    const row = amounts.getByRole('row').filter({ hasText: dish.name });
    await expect(row).toContainText('Dik, Kaas');
    await expect(row).toContainText(euros(before.amounts.total.netCents));
    await expect(amounts).toContainText('Btw 9%');
    const after = await desk.read({ orderId });
    expect(after.amounts).toEqual(before.amounts);
    expect(after.lines.map(({ choices }) => choices)).toEqual(
        before.lines.map(({ choices }) => choices),
    );
});
