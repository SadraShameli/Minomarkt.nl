import { readMode, ShopMode } from '@minomarkt/shared/mode';
import {
    MessageChannel,
    MessageKind,
} from '@minomarkt/shared/values/message-kinds';
import { Role } from '@minomarkt/shared/values/people';
import type { Page } from '@playwright/test';
import { z } from 'zod';

import {
    askQuestion,
    dashboard,
    doConfirmed,
    fillPassword,
    makePerson,
    type OwnPerson,
    savedStateAt,
    signInByCall,
} from '../access/own-staff.ts';
import { readSetting } from '../fixtures/settings.ts';
import { expect, inventVisitorAddress, test } from '../fixtures/shop.ts';
import { BOT, withPretendBot } from './pretend-bot.ts';
import {
    confirmIn,
    expectSaved,
    sendConfirmed,
    type SignedIn,
    signInAs,
} from './settings-page.ts';

const STAFF = '/admin/shop/staff';
const CHATS = '/admin/shop/telegram/chats';
const WRONG_SECRETS = 10;
const STRANGER = 1003;
const NUMBERS = 'Telegram-nummers';
const ORDERS = /\/app\/orders$/;
const PROFILE = /\/app\/settings\/profile$/;
const INVITE_LINK = /https?:\/\/[^\s"'<>]+\/invite\?token=[^\s"'<>]+/;

const Chats = z.object({
    chats: z.array(
        z.object({
            bot: z.string(),
            chatId: z.string(),
            events: z.array(z.string()),
            forms: z.array(z.string()),
            id: z.string().nullable(),
            label: z.string(),
            on: z.boolean(),
            silent: z.boolean(),
        }),
    ),
});

const TelegramState = z.object({
    messages: z.array(z.object({ chatId: z.string(), text: z.string() })),
});

async function openStaff(page: Page): Promise<void> {
    await page.goto(dashboard('/app/settings/medewerkers'));
    await expect(
        page.getByRole('heading', { exact: true, name: 'Medewerkers' }),
    ).toBeVisible();
}

function rowOf(page: Page, { email }: Pick<OwnPerson, 'email'>) {
    return page.getByRole('row').filter({ hasText: email });
}

async function chooseWork(
    page: Page,
    { name }: Pick<OwnPerson, 'name'>,
    work: string,
): Promise<void> {
    await page.getByRole('button', { name: `Aanpassen: ${name}` }).click();
    await page.getByRole('menuitem', { exact: true, name: work }).click();
}

async function giveNumber(
    page: Page,
    person: OwnPerson,
    number: number,
): Promise<void> {
    await openStaff(page);
    await chooseWork(page, person, 'Aanpassen');
    const panel = page.getByRole('dialog');
    await panel.getByLabel(NUMBERS).fill(String(number));
    await panel.getByRole('button', { name: 'Opslaan' }).click();
    await confirmIn(page);
}

async function askBot(page: Page, text: string): Promise<string> {
    const address = new URL('/state', readSetting('TELEGRAM_API_ROOT')).href;
    const read = async () => {
        const state = await page.request.get(address);
        return TelegramState.parse(await state.json()).messages.filter(
            (message) =>
                message.chatId === String(STRANGER) && message.text !== text,
        );
    };
    const before = (await read()).length;
    const typed = await page.request.post(address, {
        data: {
            action: 'type',
            chatId: String(STRANGER),
            text,
            userId: STRANGER,
        },
    });
    expect(typed.ok()).toBe(true);
    await expect.poll(async () => (await read()).length).toBe(before + 1);
    return (await read()).at(-1)?.text ?? '';
}

test.describe('staff', () => {
    let owner: SignedIn;

    test.beforeEach(async ({ newVisitor, request }) => {
        owner = await signInAs(Role.Owner, { newVisitor, request });
    });

    test('start with an invitation by mail', async ({
        messages,
        newVisitor,
    }) => {
        const { page } = owner;
        const email = `${crypto.randomUUID()}@example.test`;
        const name = 'Verzonnen Nieuweling';
        await openStaff(page);
        await page
            .getByRole('button', { name: 'Medewerker uitnodigen' })
            .click();
        const panel = page.getByRole('dialog');
        await panel.getByLabel('Naam').fill(name);
        await panel.getByLabel('E-mailadres').fill(email);
        await panel
            .getByRole('button', { name: 'Medewerker uitnodigen' })
            .click();
        await expect(page.getByRole('alertdialog')).toContainText(
            `${name} krijgt een uitnodiging op ${email} en wordt medewerker.`,
        );
        await confirmIn(page);
        await expectSaved(page);
        await expect(rowOf(page, { email })).toContainText('Uitgenodigd tot');

        const { text } = await messages.waitFor({
            channel: MessageChannel.Email,
            kind: MessageKind.StaffInvite,
            receiver: email,
        });
        const link = INVITE_LINK.exec(text)?.[0];
        if (link === undefined) {
            throw new Error('The invitation has no link.');
        }
        const password = `wachtwoord-${crypto.randomUUID()}`;
        const visitor = await newVisitor();
        await visitor.goto(link);
        await visitor.locator('input[name="first_name"]').fill('Verzonnen');
        await visitor.locator('input[name="last_name"]').fill('Nieuweling');
        for (const field of ['password', 'repeat_password']) {
            await visitor.locator(`input[name="${field}"]`).fill(password);
        }
        const accepted = visitor.waitForResponse(/\/admin\/invites\/accept/);
        await visitor.locator('button[type="submit"]').click();
        expect((await accepted).ok()).toBe(true);
        await fillPassword(visitor, { email, password });
        if (readMode() === ShopMode.Local) {
            await expect(visitor).toHaveURL(ORDERS);
        } else {
            await expect(visitor).toHaveURL(PROFILE);
            await expect(
                visitor.getByText('Zet eerst tweestapsverificatie aan.'),
            ).toBeVisible();
        }

        await expect(async () => {
            await openStaff(page);
            await expect(rowOf(page, { email })).not.toContainText(
                'Uitgenodigd tot',
                { timeout: 1000 },
            );
        }).toPass();
    });

    test('wrong secrets of one caller leave Telegram alone', async ({
        request,
    }) => {
        test.skip(
            readMode() !== ShopMode.Local,
            'Requires the local Telegram simulator.',
        );
        await withPretendBot(owner.page, async () => {
            const address = new URL(
                `/api/webhooks/telegram/${BOT}`,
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
            const caller = inventVisitorAddress();
            for (let turn = 0; turn < WRONG_SECRETS; turn += 1) {
                expect(await call(caller)).toBe(401);
            }
            expect(await call(caller)).toBe(429);
            expect(await call(inventVisitorAddress())).toBe(401);
        });
    });

    test('get the commands of their role after their number is filled in', async ({
        request,
    }) => {
        const { page } = owner;
        const cook = await makePerson(request, Role.Staff);
        const other = await makePerson(request, Role.Staff);
        const { chats } = Chats.parse(
            await (await page.request.get(dashboard(CHATS))).json(),
        );
        try {
            await withPretendBot(page, async () => {
                const stranger = await askBot(page, '/hulp');
                expect(stranger).toContain('Toegang tot de Mino-bot');
                expect(stranger).toContain(String(STRANGER));
                try {
                    await giveNumber(page, cook, STRANGER);
                    await expectSaved(page);
                    await expect(rowOf(page, cook)).toContainText(
                        String(STRANGER),
                    );
                    await sendConfirmed(page, CHATS, {
                        chats: [
                            ...chats,
                            {
                                alerts: [],
                                bot: BOT,
                                chatId: String(STRANGER),
                                events: [],
                                forms: [],
                                id: null,
                                label: 'Verzonnen chat',
                                on: true,
                                silent: false,
                            },
                        ],
                        seen: await savedStateAt(page, CHATS),
                    });
                    const help = await askBot(page, '/hulp');
                    expect(help).toContain('Hulp bij de Mino-bot');
                    expect(help).toContain('/afhalen');
                    expect(help).not.toContain('/webhook');

                    await giveNumber(page, other, STRANGER);
                    await expect(
                        page.getByText(
                            `Dit is al in gebruik bij ${cook.name}.`,
                        ),
                    ).toBeVisible();
                    await expect(page.getByLabel(NUMBERS)).toHaveValue(
                        String(STRANGER),
                    );
                } finally {
                    await doConfirmed(page, `${STAFF}/${cook.id}`, {
                        work: 'remove',
                    });
                    const removed = await askBot(page, '/hulp');
                    expect(removed).toContain('Toegang tot de Mino-bot');
                }
            });
        } finally {
            await sendConfirmed(page, CHATS, {
                chats,
                seen: await savedStateAt(page, CHATS),
            });
        }
    });

    test('set up a new second step after they lost their phone', async ({
        newVisitor,
        request,
    }) => {
        const { page } = owner;
        const person = await makePerson(request, Role.Staff);
        const phone = await newVisitor();
        await signInByCall(phone, person);
        await openStaff(page);
        await expect(rowOf(page, person)).toContainText('Ja');
        await chooseWork(page, person, 'Tweede stap opnieuw instellen');
        await confirmIn(page);
        await expectSaved(page);
        await expect(rowOf(page, person)).toContainText('Nee');
        const refused = await phone.request.get(dashboard('/admin/orders'));
        expect(refused.status()).toBe(401);
        await expect(async () => {
            await fillPassword(phone, person);
            await expect(phone).toHaveURL(
                readMode() === ShopMode.Local ? ORDERS : PROFILE,
                { timeout: 3000 },
            );
        }).toPass();
    });

    test('are out after they are removed, and never by themselves', async ({
        newVisitor,
        request,
    }) => {
        const { page, person: me } = owner;
        const leaving = await signInAs(Role.Staff, { newVisitor, request });
        await openStaff(page);
        await page
            .getByRole('button', { name: `Aanpassen: ${me.name}` })
            .click();
        await expect(
            page.getByRole('menuitem', { name: 'Aanpassen' }),
        ).toBeVisible();
        await expect(
            page.getByRole('menuitem', { name: 'Verwijderen' }),
        ).toHaveCount(0);
        await page.keyboard.press('Escape');
        const own = `${STAFF}/${me.id}`;
        const { code } = await askQuestion(page, own, {
            work: 'remove',
        });
        const refused = await page.request.post(dashboard(own), {
            data: { confirmation: code },
        });
        expect(await refused.json()).toMatchObject({ code: 'not_allowed' });
        const lower = await askQuestion(page, own, {
            role: Role.Staff,
            seen: await savedStateAt(page, own),
            work: 'save',
        });
        const kept = await page.request.post(dashboard(own), {
            data: { confirmation: lower.code },
        });
        expect(await kept.json()).toMatchObject({ code: 'not_allowed' });

        await chooseWork(page, leaving.person, 'Verwijderen');
        await expect(page.getByRole('alertdialog')).toContainText(
            `${leaving.person.name} kan niet meer inloggen`,
        );
        await confirmIn(page);
        await expectSaved(page);
        await expect(rowOf(page, leaving.person)).toHaveCount(0);
        const closed = await leaving.page.request.get(
            dashboard('/admin/orders'),
        );
        expect(closed.status()).toBe(401);
    });
});
