import { randomUUID } from 'node:crypto';

import { ProblemCode, ShopProblem } from '@minomarkt/shared/problems';
import { MessageChannel } from '@minomarkt/shared/values/message-kinds';
import { OrderState } from '@minomarkt/shared/values/order';
import type { Page } from '@playwright/test';
import { z } from 'zod';

import { customers } from '../../../infra/start-data/data/customers.ts';
import { readSetting } from '../fixtures/settings.ts';
import { expect, test } from '../fixtures/shop.ts';
import { forgetSharedLimits, inNewsletterTurn } from './requests.ts';

const ONE_PROJECT = 'computer chromium';
const SETTINGS = '/admin/shop/settings/newsletter';
const NEXT_STATE: Readonly<Partial<Record<OrderState, OrderState>>> = {
    [OrderState.Preparing]: OrderState.Ready,
    [OrderState.Ready]: OrderState.PickedUp,
    [OrderState.Received]: OrderState.Preparing,
};

const NewsletterFacts = z.object({
    facts: z.object({ brevoAddress: z.url().nullable() }),
    version: z.string().nullable(),
});
const Orders = z.object({ orders: z.array(z.object({ id: z.string() })) });
const Order = z.object({
    contact: z.object({ email: z.string().nullable() }),
    id: z.string(),
    state: z.enum(OrderState),
});

function emailOf(key: string): string {
    const customer = customers.find((one) => one.key === key);
    if (customer === undefined) {
        throw new Error(`The invented data has no customer ${key}`);
    }
    return customer.email;
}

async function signIn(page: Page, email: string): Promise<void> {
    await page.goto('/account/');
    await page
        .getByRole('button', { name: /inloggen met een wachtwoord/ })
        .click();
    const form = page.getByRole('main').locator('form').first();
    await form.getByLabel('E-mailadres').fill(email);
    await form
        .getByLabel('Wachtwoord')
        .fill(readSetting('LOCAL_CUSTOMER_PASSWORD'));
    await form.getByRole('button', { exact: true, name: 'Inloggen' }).click();
    await expect(form.getByLabel('Wachtwoord')).toBeHidden();
}

async function openSwitch(page: Page) {
    await page.goto('/account/voorkeuren/');
    return page.getByRole('switch', { name: 'Nieuwsbrief' });
}

async function setSwitch(page: Page, isOn: boolean): Promise<void> {
    const newsletter = await openSwitch(page);
    if ((await newsletter.isChecked()) !== isOn) {
        await newsletter.click();
        await page.getByRole('button', { name: /opslaan/i }).click();
        await expect(page.getByText('Voorkeuren opgeslagen.')).toBeVisible();
    }
    await expect(await openSwitch(page)).toBeChecked({ checked: isOn });
}

async function readFacts(owner: Page) {
    const answer = await owner.request.get(SETTINGS);
    return NewsletterFacts.parse(await answer.json());
}

async function brevoAddress(owner: Page): Promise<string> {
    const { facts, version } = await readFacts(owner);
    if (facts.brevoAddress !== null) {
        return facts.brevoAddress;
    }
    const answer = await owner.request.post(SETTINGS, {
        data: {
            content: { brevoListId: '1' },
            keys: { brevoKey: 'verzonnen-sleutel' },
            version,
        },
    });
    const problem = ShopProblem.safeParse(await answer.json());
    if (
        problem.success &&
        problem.data.code === ProblemCode.NeedsConfirmation
    ) {
        await owner.request.post(SETTINGS, {
            data: { confirmation: problem.data.values.code },
        });
    }
    const saved = await readFacts(owner);
    if (saved.facts.brevoAddress === null) {
        throw new Error('The shop made no address for Brevo');
    }
    return saved.facts.brevoAddress;
}

async function pickUpOrderOf(staff: Page, email: string): Promise<void> {
    const list = await staff.request.get('/admin/orders?fields=id&limit=100');
    for (const { id } of Orders.parse(await list.json()).orders) {
        const answer = await staff.request.get(`/admin/shop/orders/${id}`);
        let order = Order.parse(await answer.json());
        if (order.contact.email !== email || !(order.state in NEXT_STATE)) {
            continue;
        }
        for (
            let to = NEXT_STATE[order.state];
            to !== undefined;
            to = NEXT_STATE[order.state]
        ) {
            await forgetSharedLimits();
            const step = await staff.request.post(
                `/admin/shop/orders/${id}/step`,
                { data: { key: randomUUID(), seenState: order.state, to } },
            );
            expect(step.ok(), await step.text()).toBe(true);
            order = Order.parse(await step.json());
        }
        return;
    }
    throw new Error(
        `${email} has no open order left. Start with fresh invented data.`,
    );
}

test.describe.configure({ mode: 'serial' });

test.beforeEach(({}, { project }) => {
    test.skip(
        project.name !== ONE_PROJECT,
        'These tests change a customer that all projects share',
    );
    test.slow();
});

test('5.7 and 5.8 the switch in the account counts at once, on and off', async ({
    page,
}) => {
    await signIn(page, emailOf('bram'));
    await inNewsletterTurn(async () => {
        await setSwitch(page, false);
        await setSwitch(page, true);
        await setSwitch(page, false);
    });
});

test('5.10 Brevo hears about a pickup, with consent', async ({
    messages,
    page,
    staffPage,
}) => {
    const email = emailOf('noor');
    const wanted = {
        channel: MessageChannel.Email,
        kind: 'brevo_contact',
        receiver: email,
    };
    await signIn(page, email);
    await inNewsletterTurn(async () => {
        await setSwitch(page, false);
        await setSwitch(page, true);
    });
    const before = (await messages.find(wanted)).length;
    await pickUpOrderOf(staffPage, email);
    await expect
        .poll(async () => (await messages.find(wanted)).length, {
            timeout: 90_000,
        })
        .toBeGreaterThan(before);
    const { text } = await messages.waitFor(wanted);
    expect(JSON.parse(text)).toEqual({
        firstName: 'Noor',
        lastOrderDay: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/),
        orderCount: expect.any(Number),
    });
});

test('5.9 unsubscribing at Brevo switches the account off', async ({
    ownerPage,
    page,
    request,
}) => {
    const email = emailOf('noor');
    await signIn(page, email);
    await inNewsletterTurn(async () => {
        await setSwitch(page, false);
        await setSwitch(page, true);
    });
    await forgetSharedLimits();
    const told = await request.post(await brevoAddress(ownerPage), {
        data: { email, event: 'unsubscribe' },
    });
    expect(told.status()).toBe(200);
    await expect(await openSwitch(page)).not.toBeChecked();
    await inNewsletterTurn(() => setSwitch(page, true));
});
