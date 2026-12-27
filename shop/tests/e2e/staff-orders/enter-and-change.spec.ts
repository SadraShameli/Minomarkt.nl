import { randomUUID } from 'node:crypto';

import { MessageKind } from '@minomarkt/shared/values/message-kinds';
import { OrderState } from '@minomarkt/shared/values/order';
import type { Page } from '@playwright/test';

import { FlowTag } from '@minomarkt/tests/flows';
import { inDatabase } from '../access/own-staff.ts';
import { expectAccessible } from '../fixtures/accessibility.ts';
import { dishOf, packageOf } from '../menu/shop-data.ts';
import { Inbox, inventCustomer } from '../messages/ordering.ts';
import {
    agree,
    chooseInMenu,
    type Desk,
    type DeskOrder,
    euros,
    expect,
    open,
    openOrder,
    question,
    SALAD,
    section,
    test,
} from './desk.ts';

const TEA = dishOf('thee-ochtendmist');
const SALAD_NAME = dishOf('salade-boomgaard').name;
const HOLD_ENDS_WITHIN_MS = 150_000;
const PLACED = /\/app\/orders\/(order_\w+)/;

async function addDish(page: Page, name: string): Promise<void> {
    const field = page.getByRole('combobox', {
        name: 'Gerecht of pakket toevoegen',
    });
    await field.click();
    await field.fill(name);
    await page.getByRole('option', { exact: true, name }).click();
}

async function openChange(
    desk: Desk,
    page: Page,
    order: DeskOrder,
): Promise<string> {
    await openOrder(page, order);
    await chooseInMenu(page, order, 'Bestelling wijzigen…');
    await expect(
        page.getByRole('heading', {
            name: `Bestelling #${order.number} wijzigen`,
        }),
    ).toBeVisible();
    const { lines } = await desk.read(order);
    return lines[0]?.name ?? '';
}

async function saveChange(page: Page): Promise<void> {
    await page.getByRole('button', { name: 'Wijziging opslaan' }).click();
    await agree(page, 'Wijziging opslaan');
    await expect(page.getByText('De bestelling is gewijzigd.')).toBeVisible();
}

test(
    'scenario 21: an order by phone is received at once',
    { tag: FlowTag.RefundAndChange },
    async ({ desk, messages, ownerPage }) => {
        const customer = inventCustomer(false);
        const { pickup } = await desk.store.fillCart();
        await open(ownerPage, '/afhalen');
        await ownerPage
            .getByRole('link', { name: 'Bestelling invoeren' })
            .click();
        const check = ownerPage.getByRole('button', {
            name: 'Controleer bestelling',
        });
        await expect(check).toBeDisabled();
        await ownerPage.getByLabel('Voornaam').fill(customer.firstName);
        await ownerPage
            .getByRole('textbox', { exact: true, name: 'Telefoonnummer' })
            .fill(customer.phone);
        await addDish(ownerPage, SALAD_NAME);
        await ownerPage.getByLabel(`Aantal ${SALAD_NAME}`).fill('2');
        await ownerPage.getByLabel('Dag', { exact: true }).fill(pickup.day);
        await ownerPage
            .getByRole('radio', { name: new RegExp(`^${pickup.start}–`) })
            .click();
        await check.click();
        await expect(
            ownerPage.getByText('De klant krijgt een bevestiging per sms.'),
        ).toBeVisible();
        await expect(ownerPage.getByText('Btw 9%')).toBeVisible();
        await expectAccessible(ownerPage, { within: 'main' });

        const place = ownerPage.getByRole('button', {
            name: 'Bestelling plaatsen',
        });
        await place.click();
        await expect(question(ownerPage)).toContainText(
            'De klant betaalt bij het afhalen.',
        );
        await agree(ownerPage, 'Bestelling plaatsen');
        await ownerPage.waitForURL(PLACED);
        const orderId = PLACED.exec(ownerPage.url())?.[1] ?? '';
        const order = await desk.read({ orderId });
        expect(order).toMatchObject({
            channel: 'dashboard',
            enteredBy: { name: 'Eva Eigenaar' },
            pickup,
            state: OrderState.Received,
        });
        await new Inbox(messages, customer).oneSms(
            MessageKind.OrderConfirmedSms,
        );
        await expect
            .poll(async () => {
                const jobs = await inDatabase(
                    (sql) =>
                        sql`select 1 from "print_job" where "order_id" = ${orderId}`,
                );
                return jobs.length;
            })
            .toBe(1);
    },
);

test('scenario 21, a lost answer: placing again gives the same order', async ({
    desk,
    ownerPage,
}) => {
    const { firstName, phone } = inventCustomer(false);
    const { pickup } = await desk.store.fillCart();
    await open(ownerPage, '/bestelling-invoeren');
    await ownerPage.getByLabel('Voornaam').fill(firstName);
    await ownerPage
        .getByRole('textbox', { exact: true, name: 'Telefoonnummer' })
        .fill(phone);
    await addDish(ownerPage, SALAD_NAME);
    await ownerPage.getByLabel('Dag', { exact: true }).fill(pickup.day);
    await ownerPage
        .getByRole('radio', { name: new RegExp(`^${pickup.start}–`) })
        .click();
    await ownerPage
        .getByRole('button', { name: 'Controleer bestelling' })
        .click();
    const place = ownerPage.getByRole('button', {
        name: 'Bestelling plaatsen',
    });
    await place.click();
    await expect(question(ownerPage)).toBeVisible();
    await ownerPage.route(
        '**/admin/shop/orders',
        async (route) => {
            await route.fetch();
            await route.abort('connectionreset');
        },
        { times: 1 },
    );
    await agree(ownerPage, 'Bestelling plaatsen');
    await expect(
        ownerPage.getByText('hij komt er nooit twee keer in'),
    ).toBeVisible();
    await place.click();
    await ownerPage.waitForURL(PLACED);
    await expect(
        ownerPage.getByText('Deze bestelling staat er één keer in.'),
    ).toBeVisible();
    await open(ownerPage, `/orders?${new URLSearchParams({ words: phone })}`);
    await expect(
        ownerPage.getByRole('link', { name: /^Bestelling #\d+ openen$/ }),
    ).toHaveCount(1);
});

test('scenario 21, a refusal: what was typed stays', async ({
    desk,
    ownerPage,
}) => {
    const { pickup } = await desk.store.fillCart();
    await open(ownerPage, '/bestelling-invoeren');
    await ownerPage.getByLabel('Voornaam').fill('Femke');
    await ownerPage
        .getByRole('textbox', { exact: true, name: 'Telefoonnummer' })
        .fill('0612345678');
    await addDish(ownerPage, SALAD_NAME);
    await ownerPage.getByLabel('Dag', { exact: true }).fill(pickup.day);
    await ownerPage
        .getByRole('radio', { name: new RegExp(`^${pickup.start}–`) })
        .click();
    await ownerPage
        .getByRole('radio', { name: 'Online, met een betaallink' })
        .click();
    await ownerPage
        .getByRole('button', { name: 'Controleer bestelling' })
        .click();
    await expect(ownerPage.getByRole('alert').last()).toContainText(
        'Vul bij de contactgegevens een e-mailadres in.',
    );
    await expect(ownerPage.getByLabel('Voornaam')).toHaveValue('Femke');
    await expect(
        ownerPage.getByLabel(`Aantal ${SALAD_NAME}`),
    ).toHaveValue('1');
});

test('scenario 22: an entered order that nobody pays expires like any other', async ({
    desk,
    messages,
    ownerPage,
}) => {
    const customer = inventCustomer(true);
    const { pickup } = await desk.store.fillCart();
    const orderId = await desk.enter({
        contact: {
            email: customer.email,
            firstName: customer.firstName,
            lastName: '',
            phone: customer.phone,
        },
        dishes: [
            { choices: [], dishId: await desk.dishId(SALAD), pieces: 1 },
        ],
        pickup,
        way: 'online',
    });
    const inbox = new Inbox(messages, customer);
    await inbox.oneMail(MessageKind.PaymentLink);
    const status = await openOrder(ownerPage, { orderId });
    await expect(status.getByText('Wacht op betaling')).toBeVisible();
    await expect(
        status.getByText(/^We houden de afhaaltijd vast tot/),
    ).toBeVisible();
    await inDatabase((sql) =>
        sql.begin(async (work) => {
            await work`update "pickup_booking" set "hold_until" = now() - interval '1 minute' where "order_id" = ${orderId}`;
            await work`update "order_record" set "hold_until" = now() - interval '1 minute' where "order_id" = ${orderId}`;
        }),
    );
    await expect
        .poll(async () => (await desk.read({ orderId })).state, {
            intervals: [5000],
            timeout: HOLD_ENDS_WITHIN_MS,
        })
        .toBe(OrderState.PaymentExpired);
});

test(
    'scenario 23: a paid order that becomes dearer says what is left',
    { tag: FlowTag.RefundAndChange },
    async ({ desk, mollie, ownerPage, page }) => {
        const order = await desk.paid(page, mollie);
        await openChange(desk, ownerPage, order);
        await addDish(ownerPage, TEA.name);
        await ownerPage
            .getByRole('button', { name: 'Controleer wijziging' })
            .click();
        await expect(ownerPage.getByText('toegevoegd')).toBeVisible();
        await expect(
            ownerPage.getByText(/^De klant betaalt .* bij\./),
        ).toContainText(euros(TEA.priceCents ?? 0));
        await saveChange(ownerPage);
        const status = await openOrder(ownerPage, order);
        await expect(status.getByText('Ontvangen')).toBeVisible();
        await expect(
            section(ownerPage, 'Betaling en terugbetalingen').getByText(
                /^Nog te ontvangen/,
            ),
        ).toContainText(euros(TEA.priceCents ?? 0));
        expect(await desk.read(order)).toMatchObject({
            state: OrderState.Received,
            toCollectCents: TEA.priceCents,
        });
    },
);

test('scenario 24: a cheaper cash order is collected at the new amount', async ({
    desk,
    ownerPage,
}) => {
    const order = await desk.order({ dishAddresses: [SALAD, TEA.address] });
    const before = await desk.read(order);
    await openChange(desk, ownerPage, order);
    await ownerPage
        .getByRole('button', { name: `${TEA.name} verwijderen` })
        .click();
    await ownerPage
        .getByRole('button', { name: 'Controleer wijziging' })
        .click();
    await expect(ownerPage.getByText('verwijderd')).toBeVisible();
    await expect(
        ownerPage.getByText(/^Te betalen bij het afhalen:/),
    ).toContainText(euros(before.toCollectCents));
    await saveChange(ownerPage);
    const after = await desk.read(order);
    expect(after.toCollectCents).toBe(after.amounts.total.netCents);
    expect(after.toCollectCents).toBeLessThan(before.toCollectCents);
});

test('scenario 25: a package without one dish loses its discount', async ({
    desk,
    ownerPage,
}) => {
    const tandem = packageOf('duo');
    const order = await desk.order({ packageAddress: tandem.address });
    const { lines } = await desk.read(order);
    const name = await openChange(desk, ownerPage, order);
    await ownerPage
        .getByRole('button', { name: `${name} verwijderen` })
        .first()
        .click();
    await ownerPage
        .getByRole('button', { name: 'Controleer wijziging' })
        .click();
    await expect(
        ownerPage.getByText(
            new RegExp(
                `^${tandem.name} is niet meer compleet\\. De pakketkorting van .* vervalt\\.$`,
            ),
        ),
    ).toBeVisible();
    await expect(
        ownerPage.getByRole('heading', { exact: true, name: 'Nieuw' }),
    ).toBeVisible();
    expect((await desk.read(order)).lines).toEqual(lines);
});

test('a change of two owners: the second sees the new order and keeps the form', async ({
    desk,
    ownerPage,
}) => {
    const order = await desk.order();
    const name = await openChange(desk, ownerPage, order);
    await ownerPage.getByLabel(`Aantal ${name}`).fill('3');
    await ownerPage
        .getByRole('button', { name: 'Controleer wijziging' })
        .click();
    const save = ownerPage.getByRole('button', { name: 'Wijziging opslaan' });
    await expect(save).toBeVisible();
    await desk.step(order, OrderState.Preparing);
    await save.click();
    await expect(ownerPage.getByRole('alert').last()).toContainText(
        'De bestelling is intussen gewijzigd',
    );
    await expect(ownerPage.getByLabel(`Aantal ${name}`)).toHaveValue('3');
});

test('the contact details of one order change only there', async ({
    desk,
    ownerPage,
}) => {
    const order = await desk.order();
    const firstName = `Bep${randomUUID().slice(0, 6)}`;
    await openOrder(ownerPage, order);
    await chooseInMenu(ownerPage, order, 'Contactgegevens wijzigen…');
    const drawer = ownerPage.getByRole('dialog');
    await drawer.getByLabel('Voornaam').fill(firstName);
    await drawer.getByRole('button', { name: 'Wijzigen' }).click();
    await expect(question(ownerPage)).toContainText(
        'Dit wijzigt alleen deze bestelling.',
    );
    await agree(ownerPage, 'Wijzigen');
    await expect(section(ownerPage, 'Klant')).toContainText(firstName);
});
