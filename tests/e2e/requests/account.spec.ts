import {
    MessageChannel,
    MessageKind,
} from '@minomarkt/shared/values/message-kinds';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';
import type { Page } from '@playwright/test';
import { z } from 'zod';

import { inDatabase } from '../access/own-staff.ts';
import {
    type AccountPage,
    inventEmail,
    inventPassword,
} from '../account/account-page.ts';
import {
    addEarlierOrders,
    expect,
    test as base,
} from '../account/customer-orders.ts';
import { saveGroup } from '../settings/settings-page.ts';
import { inNewsletterTurn } from './requests.ts';

const ONE_PROJECT = 'computer chromium';
const PREFERENCES = '/account/voorkeuren/';
const SETTINGS = '/admin/shop/settings/newsletter';
const LONGEST_EVENT_MS = 90_000;

const NewsletterFacts = z.object({
    facts: z.object({ brevoAddress: z.url().nullable() }),
});
const StoredSetting = z.object({
    content: z.record(z.string(), z.unknown()),
    encrypted_keys: z.record(z.string(), z.string()).nullable(),
});
const Version = z.object({ id: z.string() });

type StoredNewsletter = Awaited<ReturnType<typeof readStoredNewsletter>>;

function newsletterSwitch(page: Page) {
    return page.getByRole('switch', { name: 'Nieuwsbrief' });
}

async function expectSwitch(
    account: AccountPage,
    isOn: boolean,
): Promise<void> {
    await account.open(PREFERENCES);
    await expect(newsletterSwitch(account.page)).toBeChecked({
        checked: isOn,
    });
}

async function setSwitch(account: AccountPage, isOn: boolean): Promise<void> {
    await expectSwitch(account, !isOn);
    await newsletterSwitch(account.page).click();
    await account.button('Voorkeuren opslaan').click();
    await expect(
        account.page.getByText('Voorkeuren opgeslagen.').first(),
    ).toBeVisible();
    await expectSwitch(account, isOn);
}

async function readBrevoAddress(owner: Page): Promise<string | null> {
    const answer = await owner.request.get(SETTINGS);
    return NewsletterFacts.parse(await answer.json()).facts.brevoAddress;
}

function readStoredNewsletter() {
    return inDatabase(async (sql) => {
        const { Newsletter } = SettingGroup;
        const [setting] = await sql<
            unknown[]
        >`select "content", "encrypted_keys" from "setting" where "group" = ${Newsletter}`;
        const versions = await sql<
            unknown[]
        >`select "id" from "setting_version" where "group" = ${Newsletter}`;
        return {
            setting:
                setting === undefined ? null : StoredSetting.parse(setting),
            versions: z.array(Version).parse(versions),
        };
    });
}

function putNewsletterBack({ setting, versions }: StoredNewsletter) {
    return inDatabase(async (sql) => {
        const { Newsletter } = SettingGroup;
        const known = versions.map(({ id }) => id).join(',');
        await sql`delete from "setting_version" where "group" = ${Newsletter} and "id" <> all(string_to_array(${known}, ','))`;
        if (setting === null) {
            await sql`delete from "setting" where "group" = ${Newsletter}`;
            return;
        }
        const content = JSON.stringify(setting.content);
        const keys =
            setting.encrypted_keys && JSON.stringify(setting.encrypted_keys);
        await sql`update "setting" set "content" = ${content}::text::jsonb, "encrypted_keys" = ${keys}::text::jsonb where "group" = ${Newsletter}`;
    });
}

const test = base.extend<{ brevoAddress: string }>({
    brevoAddress: async ({ ownerPage }, use) => {
        const known = await readBrevoAddress(ownerPage);
        if (known !== null) {
            await use(known);
            return;
        }
        const before = await readStoredNewsletter();
        try {
            await saveGroup(
                ownerPage,
                SettingGroup.Newsletter,
                { brevoListId: '1' },
                { brevoKey: 'verzonnen-sleutel' },
            );
            const made = await readBrevoAddress(ownerPage);
            if (made === null) {
                throw new Error('The shop made no address for Brevo');
            }
            await use(made);
        } finally {
            await putNewsletterBack(before);
        }
    },
});

test.beforeEach(({}, { project }) => {
    test.skip(
        project.name !== ONE_PROJECT,
        'The account and Brevo answer the same in every browser',
    );
});

test('5.7 and 5.8 the switch in the account counts at once, on and off', async ({
    account,
}) => {
    await account.makeAccount(MessageKind.SignInLinkNew);
    await inNewsletterTurn(async () => {
        await setSwitch(account, true);
        await setSwitch(account, false);
    });
});

test('5.9 unsubscribing at Brevo switches the account off', async ({
    account,
    brevoAddress,
    request,
}) => {
    const email = await account.makeAccount(MessageKind.SignInLinkNew);
    await inNewsletterTurn(() => setSwitch(account, true));
    const told = await request.post(brevoAddress, {
        data: { email, event: 'unsubscribe' },
    });
    expect(told.status()).toBe(200);
    await expectSwitch(account, false);
});

test('5.10 Brevo hears about a pickup, with consent', async ({
    account,
    messages,
    orders,
    page,
}) => {
    const email = await account.makeAccount(MessageKind.SignInLinkNew);
    await inNewsletterTurn(() => setSwitch(account, true));
    const order = await orders.place(email);
    await addEarlierOrders(page);
    const wanted = {
        channel: MessageChannel.Email,
        kind: 'brevo_contact',
        receiver: email,
    };
    expect(await messages.find(wanted)).toEqual([]);
    await orders.pickUp(order);
    await expect
        .poll(async () => (await messages.find(wanted)).length, {
            timeout: LONGEST_EVENT_MS,
        })
        .toBe(1);
    const { text } = await messages.waitFor(wanted);
    expect(JSON.parse(text)).toMatchObject({
        attributes: {
            LAST_ORDER_AT: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/),
            ORDER_COUNT: 1,
        },
    });
});

test('the newsletter goes along to another address', async ({
    account,
    page,
}) => {
    const oldEmail = await account.makeAccount(MessageKind.SignInLinkNew);
    const password = inventPassword();
    await account.choosePassword(MessageKind.PasswordReset, oldEmail, password);
    const newEmail = inventEmail();
    await inNewsletterTurn(async () => {
        await setSwitch(account, true);
        await account.askOtherEmail(newEmail, password);
        await account.open(
            await account.linkInMail(MessageKind.EmailChangeConfirm, newEmail),
        );
        await account.button('Bevestigen').click();
        await expect(
            page.getByText(/Je\s+e.mailadres\s+is\s+gewijzigd\./),
        ).toBeVisible();
    });
    await expectSwitch(account, true);
});
