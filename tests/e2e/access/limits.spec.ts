import { randomInt } from 'node:crypto';

import { TelegramSettings } from '@minomarkt/shared/settings/telegram';
import { Role } from '@minomarkt/shared/values/people';
import type { APIRequestContext } from '@playwright/test';
import { z } from 'zod';

import { AccountPage } from '../account/account-page.ts';
import { readSetting } from '../fixtures/settings.ts';
import { expect, test } from '../fixtures/shop.ts';
import { dashboard, fillPassword, makePerson } from './own-staff.ts';

const StoredTelegram = z.object({ content: TelegramSettings });

const SIGN_IN = dashboard('/auth/user/emailpass');
const PASSWORD_LINK = dashboard('/auth/user/emailpass/reset-password');
const TOO_MANY =
    'Te veel inlogpogingen. Probeer het over een paar minuten opnieuw.';
const TRIES = 5;
const WRONG_SECRETS = 10;

function newNetwork(): string {
    const part = () => randomInt(1, 0xff_ff).toString(16);
    return `2001:db8:${part()}:${part()}`;
}

function newEmail(): string {
    return `${crypto.randomUUID()}@example.test`;
}

async function askPasswordLink(
    request: APIRequestContext,
    identifier: string,
    headers: Record<string, string>,
): Promise<number> {
    const response = await request.post(PASSWORD_LINK, {
        data: { identifier },
        headers,
    });
    return response.status();
}

test('five wrong passwords stop that visitor, and nobody else', async ({
    newVisitor,
    request,
}) => {
    const person = await makePerson(request, Role.Staff);
    const page = await newVisitor();
    for (let turn = 0; turn < TRIES; turn += 1) {
        const wrong = page.waitForResponse(SIGN_IN);
        await fillPassword(page, { ...person, password: 'verkeerd' });
        expect((await wrong).status()).toBe(401);
    }
    await fillPassword(page, person);
    await expect(page.getByText(TOO_MANY)).toBeVisible();
    const elsewhere = await request.post(SIGN_IN, {
        data: { email: person.email, password: person.password },
        headers: { 'x-forwarded-for': `${newNetwork()}::1` },
    });
    expect(elsewhere.ok()).toBe(true);
});

test('a right password is never counted', async ({ request }) => {
    const { email, password } = await makePerson(request, Role.Staff);
    for (let turn = 0; turn < 2 * TRIES; turn += 1) {
        const right = await request.post(SIGN_IN, {
            data: { email, password },
            headers: { 'x-forwarded-for': `${newNetwork()}::1` },
        });
        expect(right.ok()).toBe(true);
    }
});

test('another address in the same network is the same visitor', async ({
    request,
}) => {
    const network = newNetwork();
    const email = newEmail();
    for (let turn = 1; turn <= TRIES; turn += 1) {
        const visitor = { 'x-forwarded-for': `${network}::${turn}` };
        expect(await askPasswordLink(request, email, visitor)).not.toBe(429);
    }
    const last = { 'x-forwarded-for': `${network}:9:9:9:9` };
    expect(await askPasswordLink(request, email, last)).toBe(429);
});

test('a made-up visitor from outside changes nothing', async ({ request }) => {
    const from = `${newNetwork()}::1`;
    const email = newEmail();
    const ask = (turn: number) =>
        askPasswordLink(request, email, {
            'x-forwarded-for': from,
            'x-site-key': 'verzonnen-sleutel',
            'x-visitor-ip': `192.0.2.${turn}`,
        });
    for (let turn = 1; turn <= TRIES; turn += 1) {
        expect(await ask(turn)).not.toBe(429);
    }
    expect(await ask(TRIES + 1)).toBe(429);
});

test('wrong secrets of one caller leave Telegram alone', async ({
    ownerPage,
    request,
}) => {
    const settings = await ownerPage.request.get(
        '/admin/shop/settings/telegram',
    );
    const { content } = StoredTelegram.parse(await settings.json());
    const [bot] = content.bots;
    test.skip(bot === undefined, 'This shop has no bot.');
    const address = new URL(
        `/api/webhooks/telegram/${bot?.id}`,
        readSetting('SITE_ADDRESS'),
    ).href;
    const call = async (from: string) => {
        const response = await request.post(address, {
            data: { update_id: 1 },
            headers: {
                'x-forwarded-for': from,
                'x-site-key': 'verzonnen-sleutel',
                'x-telegram-bot-api-secret-token': 'verkeerd',
                'x-visitor-ip': '192.0.2.1',
            },
        });
        return response.status();
    };
    const caller = `${newNetwork()}::1`;
    for (let turn = 0; turn < WRONG_SECRETS; turn += 1) {
        expect(await call(caller)).toBe(401);
    }
    expect(await call(caller)).toBe(429);
    expect(await call(`${newNetwork()}::1`)).toBe(401);
});

test('a customer reads the same sentence', async ({ messages, page }) => {
    const account = new AccountPage(page, messages);
    const button = page
        .getByRole('main')
        .getByRole('button', { exact: true, name: 'Inloggen' });
    await account.typePassword(
        `${crypto.randomUUID()}@example.test`,
        'verkeerd-woord',
    );
    for (let turn = 0; turn <= TRIES; turn += 1) {
        await account.passwordField().fill('verkeerd-woord');
        await button.click();
        await expect(page.getByRole('main').getByRole('alert')).toBeVisible();
        await expect(button).toBeEnabled();
    }
    await expect(page.getByText(TOO_MANY)).toBeVisible();
});
