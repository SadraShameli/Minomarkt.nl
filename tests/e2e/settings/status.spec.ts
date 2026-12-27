import { randomUUID } from 'node:crypto';

import {
    MessageChannel,
    MessageKind,
} from '@minomarkt/shared/values/message-kinds';
import { Role } from '@minomarkt/shared/values/people';
import type { Page } from '@playwright/test';
import { z } from 'zod';

import { dashboard, inDatabase } from '../access/own-staff.ts';
import { readOrder } from '../customers/invented.ts';
import { readSetting } from '../fixtures/settings.ts';
import { expect, test } from '../fixtures/shop.ts';
import { openStore } from '../fixtures/store.ts';
import {
    confirmIn,
    sendConfirmed,
    type SignedIn,
    signInAs,
} from './settings-page.ts';
import { switchSmsOff, switchSmsOn } from './sms-switch.ts';

const Speed = z.object({ running: z.object({ name: z.string() }) });

const FRESH_WITHIN_MS = 60_000;
const LONGEST_READING_MS = 15_000;
const PRETEND_BOT = '7000000001:invented-token-of-the-pretend-telegram';
const FAULT = 'Verzonnen storing van de sms-dienst';
const TRY_AGAIN = 'Opnieuw proberen';
const SMS = 'Bevestiging zonder e-mailadres';

async function openStatus(page: Page): Promise<void> {
    await page.goto(dashboard('/app/settings/status'));
}

async function expectOnStatus(
    page: Page,
    texts: readonly (RegExp | string)[],
): Promise<void> {
    await expect(async () => {
        await openStatus(page);
        for (const text of texts) {
            await expect(page.getByText(text).first()).toBeVisible({
                timeout: LONGEST_READING_MS,
            });
        }
    }).toPass({ timeout: FRESH_WITHIN_MS + LONGEST_READING_MS });
}

function telegramAddress(path: string): string {
    return `http://localhost:${readSetting('TELEGRAM_PORT')}${path}`;
}

async function setTelegram(page: Page, mode: 'down' | 'up'): Promise<void> {
    const answer = await page.request.post(telegramAddress('/state'), {
        data: { action: 'mode', mode },
    });
    expect(answer.ok()).toBe(true);
}

async function breakSms(): Promise<void> {
    await inDatabase(async (sql) => {
        await sql.unsafe(`
            create or replace function "break_sms"() returns trigger
            language plpgsql as $$
            begin
                if new."state" = 'sent' and new."kind" = '${MessageKind.OrderConfirmedSms}' then
                    new."state" := 'failed';
                    new."last_error" := '${FAULT}';
                    new."sent_at" := null;
                    new."values" := old."values";
                end if;
                return new;
            end
            $$;
        `);
        await sql.unsafe(
            'create or replace trigger "break_sms" before update on "message" for each row execute function "break_sms"();',
        );
    });
}

async function repairSms(): Promise<void> {
    await inDatabase((sql) =>
        sql.unsafe('drop function if exists "break_sms"() cascade;'),
    );
}

async function forgetSending(receiver: string): Promise<void> {
    await inDatabase(
        (sql) => sql`delete from "notification" where "to" = ${receiver}`,
    );
}

test.describe('the page Status', () => {
    let owner: SignedIn;

    test.beforeEach(async ({ newVisitor, request }) => {
        owner = await signInAs(Role.Owner, { newVisitor, request });
    });

    test('shows each job with its times', async () => {
        const { page } = owner;
        await openStatus(page);
        const row = (name: string) =>
            page.getByRole('row').filter({ hasText: name });
        await expect(row('Dagrapport')).toContainText('Elke dag om');
        await expect(row('Berichten versturen')).toContainText('Elke minuut');
        await expect(row('Berichten versturen')).toContainText(
            /In orde|Te laat/,
        );
    });

    test('puts a job that failed on top, with what to do', async () => {
        const { page } = owner;
        const id = `jobrun_${randomUUID()}`;
        await inDatabase(
            (sql) =>
                sql`insert into "job_run" ("id", "job", "turn", "started_at", "finished_at", "complete", "error") values (${id}, 'morning-report', ${id}, now(), now(), false, 'Verzonnen fout')`,
        );
        try {
            await expectOnStatus(page, [
                'Hier moet je naar kijken',
                'Taak mislukt: Ochtendrapport',
                'De winkel probeert het vanzelf opnieuw.',
                'Verzonnen fout',
            ]);
            await expect(
                page
                    .getByRole('main')
                    .getByRole('heading', { level: 2 })
                    .first(),
            ).toHaveText('Hier moet je naar kijken');
        } finally {
            await inDatabase(
                (sql) => sql`delete from "job_run" where "id" = ${id}`,
            );
        }
    });

    test('says in words that a printer is silent', async () => {
        const { page } = owner;
        const id = `station-${randomUUID()}`;
        const name = `Verzonnen printer ${id.slice(-6)}`;
        await inDatabase(
            (sql) =>
                sql`insert into "print_station" ("id", "name", "paper", "key_hash", "last_seen_at") values (${id}, ${name}, 'thermal', '', now() - interval '1 hour')`,
        );
        try {
            await expectOnStatus(page, [
                `De printer ${name} is stil`,
                'Controleer of de computer en de printer aan staan.',
            ]);
            const printer = page
                .getByRole('listitem')
                .filter({ hasText: `${name} (80 mm)` });
            await expect(printer).toContainText('Stil');
        } finally {
            await inDatabase(
                (sql) => sql`delete from "print_station" where "id" = ${id}`,
            );
        }
    });

    test('says in words that the bot is disconnected', async () => {
        const { page } = owner;
        const moved = await page.request.post(
            telegramAddress(`/bot${PRETEND_BOT}/setWebhook`),
            {
                data: {
                    secret_token: 'verzonnen',
                    url: 'https://ergens-anders.example.test/',
                },
            },
        );
        expect(moved.ok()).toBe(true);
        try {
            await expectOnStatus(page, [
                /^De Telegram-bot .+ is niet verbonden$/,
                'Niet verbonden',
            ]);
        } finally {
            await sendConfirmed(page, '/admin/shop/telegram/connect', {});
        }
    });

    test('shows the rest while Telegram gives no answer', async () => {
        const { page } = owner;
        await setTelegram(page, 'down');
        try {
            await expectOnStatus(page, [
                'Telegram geeft geen antwoord',
                'Automatische taken',
                'Verbindingen',
            ]);
        } finally {
            await setTelegram(page, 'up');
        }
    });

    test('says that a service without a key is off, and asks nothing', async () => {
        const { page } = owner;
        await openStatus(page);
        for (const name of ['Bird', 'Postcode.eu']) {
            await expect(
                page.getByRole('listitem').filter({ hasText: name }),
            ).toContainText(/uit/i);
            await expect(
                page.getByText(`Geen sleutel voor ${name}`),
            ).toHaveCount(0);
        }
    });

    test('lets the owner send a failed message again', async ({
        messages,
        newVisitor,
        playwright,
        request,
    }) => {
        const { page } = owner;
        const store = await openStore(playwright);
        await switchSmsOn(page);
        await breakSms();
        try {
            const { orderId } = await store.order();
            const { contact } = await readOrder(page, orderId);
            const wanted = {
                channel: MessageChannel.Sms,
                kind: MessageKind.OrderConfirmedSms,
                receiver: contact.phone,
            };
            const lineOn = (one: Page) =>
                one
                    .getByRole('listitem')
                    .filter({ hasText: SMS })
                    .filter({
                        has: one.locator(`a[href$="/orders/${orderId}"]`),
                    });
            const staff = await signInAs(Role.Staff, { newVisitor, request });
            await expect(async () => {
                await openStatus(staff.page);
                await expect(lineOn(staff.page)).toContainText(FAULT, {
                    timeout: 2000,
                });
            }).toPass({ timeout: FRESH_WITHIN_MS });
            await expect(
                staff.page.getByRole('button', { name: TRY_AGAIN }),
            ).toHaveCount(0);

            await repairSms();
            await forgetSending(contact.phone);
            const pressedAt = new Date().toISOString();
            await openStatus(page);
            await lineOn(page).getByRole('button', { name: TRY_AGAIN }).click();
            await expect(lineOn(page)).toHaveCount(0);
            await expect
                .poll(async () =>
                    (await messages.find(wanted)).some(
                        ({ keptAt }) => keptAt > pressedAt,
                    ),
                )
                .toBe(true);
        } finally {
            await repairSms();
            await switchSmsOff();
            await store.close();
        }
    });

    test('measures slow pages and removes the measurement', async () => {
        const { page } = owner;
        await openStatus(page);
        await expect(page.getByLabel('Hoe lang, in minuten')).toHaveValue('15');
        await page
            .getByLabel('Alleen langzamer dan, in milliseconden')
            .fill('5');
        await page.getByLabel('Deel van de aanvragen, in procent').fill('100');
        await page
            .getByRole('button', { exact: true, name: 'Starten' })
            .click();
        await expect(page.getByText(/^De meting loopt tot/)).toBeVisible();
        await expect(
            page.getByText('Alleen aanvragen langzamer dan 5 ms.'),
        ).toBeVisible();
        const shown = await page.request.get(dashboard('/admin/shop/speed'));
        const { running } = Speed.parse(await shown.json());
        const line = page.getByRole('row').filter({
            has: page.locator(`a[href$="/speed/${running.name}/file"]`),
        });
        await expect(async () => {
            await openStatus(page);
            await expect(line).toBeVisible({ timeout: 2000 });
        }).toPass({ timeout: FRESH_WITHIN_MS });
        await page
            .getByRole('button', { exact: true, name: 'Stoppen' })
            .click();
        await expect(
            page.getByRole('button', { exact: true, name: 'Starten' }),
        ).toBeVisible();
        const file = await page.request.get(
            dashboard(`/admin/shop/speed/${running.name}/file`),
        );
        expect(await file.json()).toHaveProperty('nodes');
        await line.getByRole('button', { name: 'Verwijderen' }).click();
        await expect(page.getByRole('alertdialog')).toContainText(
            'Je kunt dit niet terugdraaien.',
        );
        await confirmIn(page, 'Verwijderen');
        await expect(line).toHaveCount(0);
    });
});
