import { MenuRunState } from '@minomarkt/medusa/src/workflows/google/menu-run';
import { GooglePermission } from '@minomarkt/shared/settings/google';
import {
    AlertKind,
    MessageChannel,
    MessageKind,
} from '@minomarkt/shared/values/message-kinds';
import { Role } from '@minomarkt/shared/values/people';
import {
    ActionResult,
    SettingGroup,
    StaffAction,
} from '@minomarkt/shared/values/staff-actions';
import type { Page } from '@playwright/test';
import { z } from 'zod';

import { dashboard, readLog } from '../access/own-staff.ts';
import {
    expectSaved,
    readGroup,
    save,
    saveGroup,
    signInAs,
} from '../settings/settings-page.ts';
import {
    CLIENT_ID,
    CLIENT_SECRET,
    CONNECT,
    expect,
    GOOGLE_PAGE,
    letTenMinutesPass,
    startConnecting,
    test,
} from './google-shop.ts';

const ENDED = 'Deze aanmelding bij Google werkt niet meer.';
const NEVER = 'Nog niet verbonden';
const WORKS = 'Werkt';

const Mailbox = z.object({ shopMailbox: z.string().min(1) });

async function expectStates(
    page: Page,
    states: Readonly<Record<string, number>>,
): Promise<void> {
    for (const [state, times] of Object.entries(states)) {
        await expect(page.getByText(state, { exact: true })).toHaveCount(times);
    }
}

test('scenario 1.1: the owner connects Google with one button', async ({
    google: { page },
}) => {
    await page.goto(dashboard(GOOGLE_PAGE));
    const button = page.getByRole('button', { name: 'Verbind Google' });
    await expect(button).toBeDisabled();
    await expectStates(page, { [NEVER]: 4 });
    await page.getByLabel('OAuth-client-ID').fill(CLIENT_ID);
    await page.getByLabel('OAuth-clientgeheim').fill(CLIENT_SECRET);
    await save(page);
    await expectSaved(page);
    await button.click();
    await expect(page).toHaveURL(/winkel\/google\?verbinding=connected$/);
    await expect(page.getByText('Google is verbonden.')).toBeVisible();
    await expectStates(page, { [NEVER]: 0, [WORKS]: 4 });
});

test('scenario 1.2: one permission that is left out stops only its own work', async ({
    google,
}) => {
    const { page } = google;
    await google.fillIn();
    await google.connect([GooglePermission.MerchantCenter]);
    await expect(
        page.getByText('Nog geen toestemming voor: Merchant Center.'),
    ).toBeVisible();
    await expectStates(page, { 'Geen toestemming': 1, [WORKS]: 3 });
    const { menu, products } = await google.runJob();
    expect(menu.state).toBe(MenuRunState.Sent);
    expect(products.state).toBe('not_connected');
    expect((await google.sentMenu()).sections.length).toBeGreaterThan(0);
    expect(await google.products()).toEqual([]);
});

test('scenario 1.3: staff cannot connect Google, and the log says so', async ({
    google,
    newVisitor,
    request,
}) => {
    await google.fillIn();
    const { page, person } = await signInAs(Role.Staff, {
        newVisitor,
        request,
    });
    const opened = await page.goto(dashboard(CONNECT));
    expect(opened?.status()).toBe(403);
    const pressed = await page.request.post(dashboard(CONNECT));
    expect(pressed.status()).toBe(403);
    await expect
        .poll(() => readLog(person))
        .toContainEqual({
            action: StaffAction.GoogleConnect,
            result: ActionResult.Refused,
        });
});

test('scenario 1.4: a changed client stops the work with one alert', async ({
    google,
    messages,
    page: site,
}) => {
    const { page } = google;
    const stored = await readGroup(page, SettingGroup.Messages);
    const { shopMailbox: receiver } = Mailbox.parse(stored.content);
    await google.fillIn();
    await google.connect();
    await saveGroup(page, SettingGroup.Google, {
        clientId: `andere-${CLIENT_ID}`,
    });
    const changedAt = new Date().toISOString();
    for (const { menu, products } of [
        await google.runJob(),
        await google.runJob(),
    ]) {
        expect(menu.state).toBe(MenuRunState.NotConnected);
        expect(products.state).toBe('not_connected');
    }
    expect(await google.keptMenus()).toBeNull();
    expect(await google.products()).toEqual([]);
    expect(await google.countAlerts(AlertKind.KeysUnreadable)).toBe(1);
    await expect
        .poll(
            async () =>
                (
                    await messages.find({
                        channel: MessageChannel.Email,
                        kind: MessageKind.ShopSetupProblem,
                        receiver,
                    })
                ).filter(
                    ({ keptAt, text }) =>
                        keptAt > changedAt &&
                        text.includes('Verbind Google opnieuw'),
                ).length,
            { timeout: 90_000 },
        )
        .toBe(1);
    await page.goto(dashboard(GOOGLE_PAGE));
    await expectStates(page, { Gestopt: 4 });
    const menuPage = await site.goto('/menu/');
    expect(menuPage?.ok()).toBe(true);
});

test('scenario 1.5: an answer of Google counts once, here and for 10 minutes', async ({
    google,
    newVisitor,
    request,
}) => {
    const { page } = google;
    await google.fillIn();

    const forMe = await startConnecting(page);
    const other = await signInAs(Role.Owner, { newVisitor, request });
    await other.page.goto(forMe);
    await expect(other.page.getByText(ENDED)).toBeVisible();
    await expectStates(other.page, { [NEVER]: 4 });

    const late = await startConnecting(page);
    await letTenMinutesPass();
    await page.goto(late);
    await expect(page.getByText(ENDED)).toBeVisible();
    await expectStates(page, { [NEVER]: 4 });

    const once = await startConnecting(page);
    await page.goto(once);
    await expect(page.getByText('Google is verbonden.')).toBeVisible();
    await page.goto(once);
    await expect(page.getByText(ENDED)).toBeVisible();
    await expectStates(page, { [WORKS]: 4 });
});
