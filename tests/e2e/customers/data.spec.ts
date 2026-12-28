import { ProblemCode } from '@minomarkt/shared/problems';
import {
    MessageChannel,
    MessageKind,
} from '@minomarkt/shared/values/message-kinds';
import { Role } from '@minomarkt/shared/values/people';
import type { Page } from '@playwright/test';

import { dashboard, makePerson } from '../access/own-staff.ts';
import { runJob } from '../access/run-job.ts';
import { AccountPage } from '../account/account-page.ts';
import { expect, test } from '../fixtures/shop.ts';
import { openStore } from '../fixtures/store.ts';
import { downloadText } from '../reports/report-page.ts';
import { signInAs } from '../settings/settings-page.ts';
import { handOver, makeGuest, question, readOrder } from './invented.ts';

const DATA_TAB = '/app/klantgegevens?tab=gegevens';
const FILE_LINK = /https?:\/\/[^\s"'<>]+\/mijn-gegevens\/\?[^\s"'<>]+/;
const FINISHED_WITHIN_MS = 60_000;
const LOOK_AGAIN_MS = 5000;

async function search(page: Page, contact: string): Promise<void> {
    await page.goto(dashboard(DATA_TAB));
    await page
        .getByLabel('Volledig e-mailadres of telefoonnummer')
        .fill(contact);
    await page.getByRole('button', { exact: true, name: 'Zoeken' }).click();
}

test('scenarios 11 and 14: erasing waits for the open order', async ({
    newVisitor,
    playwright,
    request,
}) => {
    test.setTimeout(300_000);
    const store = await openStore(playwright);
    const { page, person } = await signInAs(Role.Staff, {
        newVisitor,
        request,
    });
    const { firstName, order, phone } = await makeGuest(page, store);
    await store.close();
    const before = await readOrder(page, order.orderId);

    await search(page, phone);
    await expect(page.getByText('Bel het nummer eerst zelf')).toBeVisible();
    const erase = page.getByRole('button', { name: 'Alle gegevens wissen…' });
    await expect(erase).toBeDisabled();
    for (const type of ['leesbaar bestand', 'bestand voor computers']) {
        await expect(
            page.getByRole('button', { name: `Download ${type}` }),
        ).toBeDisabled();
    }
    const unticked = await page.request.post(
        dashboard('/admin/shop/people/erase'),
        { data: { contact: phone } },
    );
    expect(await unticked.json()).toMatchObject({
        code: ProblemCode.DetailsMissing,
    });

    await page
        .getByLabel('Ik heb gecontroleerd dat dit nummer van deze klant is.')
        .click();
    await erase.click();
    await expect(question(page)).toContainText(firstName);
    await expect(question(page)).toContainText(`#${order.number}`);
    await expect(question(page)).toContainText(
        'Dit kan niet ongedaan worden gemaakt.',
    );
    await question(page).getByRole('button', { name: 'Ja, wis alles' }).click();

    const own = page.getByRole('listitem').filter({ hasText: person.name });
    await expect(async () => {
        await page.goto(dashboard(DATA_TAB));
        await expect(own).toContainText(
            `Wacht op bestelling #${order.number}.`,
            { timeout: LOOK_AGAIN_MS },
        );
    }).toPass({ timeout: FINISHED_WITHIN_MS });
    expect((await readOrder(page, order.orderId)).contact).toEqual(
        before.contact,
    );

    await handOver(page, order.orderId);
    await runJob('privacy-requests', await makePerson(request, Role.Owner));
    await expect(async () => {
        await page.goto(dashboard(DATA_TAB));
        await expect(own).toContainText('klaar op', {
            timeout: LOOK_AGAIN_MS,
        });
    }).toPass({ timeout: FINISHED_WITHIN_MS });
    await expect(own).toContainText('Gewiste persoon');
    await expect(own).not.toContainText('nog niet gelukt');

    const after = await readOrder(page, order.orderId);
    expect(after.amounts).toEqual(before.amounts);
    expect(after.contact).toMatchObject({
        firstName: 'Verwijderde',
        phone: '',
    });
    await page.goto(dashboard(`/app/orders/${order.orderId}`));
    await expect(page.getByText('Verwijderde klant').first()).toBeVisible();
    await expect(page.getByText(phone)).toHaveCount(0);
});

test('staff download the data of a guest after the tick', async ({
    newVisitor,
    playwright,
    request,
}) => {
    const store = await openStore(playwright);
    const { page } = await signInAs(Role.Staff, { newVisitor, request });
    const { order, phone } = await makeGuest(page, store);
    const another = await makeGuest(page, store);
    await store.close();
    await search(page, phone);
    await page
        .getByLabel('Ik heb gecontroleerd dat dit nummer van deze klant is.')
        .click();
    for (const [button, type] of [
        ['Download leesbaar bestand', 'html'],
        ['Download bestand voor computers', 'json'],
    ] as const) {
        const file = await downloadText(page, button);
        expect(file.name).toMatch(
            new RegExp(String.raw`^mijn-gegevens-\d{4}-\d{2}-\d{2}\.${type}$`),
        );
        expect(file.text).toContain(order.number);
        expect(file.text).toContain(phone);
        expect(file.text).not.toContain(another.phone);
    }
});

test('an address that nobody used gives nothing', async ({
    newVisitor,
    request,
}) => {
    const { page } = await signInAs(Role.Staff, { newVisitor, request });
    await search(page, 'niemand@example.test');
    await expect(
        page.getByText('We bewaren niets over dit adres of nummer.'),
    ).toBeVisible();
    await search(page, 'niemand@');
    await expect(
        page.getByText('Vul een volledig e-mailadres of telefoonnummer in.'),
    ).toBeVisible();
});

test('scenario 15: the link to the own data works again', async ({
    messages,
    page,
}) => {
    test.setTimeout(240_000);
    const account = new AccountPage(page, messages);
    const receiver = await account.makeAccount(MessageKind.SignInLinkNew);
    await account.open('/account/bewerken/');
    await account.button('Vraag een kopie van je gegevens aan').click();
    await account.open(
        await account.linkInMail(MessageKind.PrivacyConfirmCopy, receiver),
    );
    await account.button('Kopie aanvragen').click();

    const { html, text } = await messages.waitFor({
        channel: MessageChannel.Email,
        kind: MessageKind.PrivacyCopyReady,
        receiver,
    });
    const [link = ''] = FILE_LINK.exec(html ?? text) ?? [];
    expect(link).not.toBe('');
    for (const turn of ['first', 'second']) {
        await page.goto(link);
        const file = await downloadText(page, 'Gegevens downloaden');
        expect(file.name, turn).toBe('mijn-gegevens.html');
        expect(file.text, turn).toContain(receiver);
        await expect(
            page.getByText('Gelukt. Het bestand staat bij je downloads.'),
        ).toBeVisible();
    }
});
