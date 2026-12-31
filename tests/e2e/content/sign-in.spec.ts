import { createHash } from 'node:crypto';

import { Role } from '@minomarkt/shared/values/people';
import type { Page } from '@playwright/test';

import { makePerson, signInByCall } from '../access/own-staff.ts';
import { readSetting } from '../fixtures/settings.ts';
import { ContentAdmin, siteAddress } from '../pages/content.ts';
import { expect, test } from './content-test.ts';
import { ExtraOwner } from './extra-owner.ts';

const CODE_LIVES_SECONDS = 60;
const ONLY_OWNERS = 'Alleen de eigenaar kan de inhoud van de site aanpassen.';

const CALLBACK = '/staff/callback?';
const isCallback = (address: URL): boolean => address.href.includes(CALLBACK);

async function holdCode(page: Page): Promise<string> {
    await page.context().clearCookies({ name: '__Host-staff' });
    await page.route(isCallback, (route) => route.abort());
    const asked = page.waitForEvent('requestfailed', (request) =>
        request.url().includes(CALLBACK),
    );
    await page.goto(siteAddress('/admin'));
    const address = (await asked).url();
    await page.unrouteAll({ behavior: 'wait' });
    return address;
}

async function secondsLeft(address: string): Promise<number> {
    const code = new URL(address).searchParams.get('code') ?? '';
    const hash = createHash('sha256').update(code).digest('hex');
    const redis = new Bun.RedisClient(readSetting('REDIS_URL'));
    try {
        const [key] = await redis.keys(`*content-code:${hash}`);
        if (key === undefined) {
            return 0;
        }
        const remaining = await redis.ttl(key);
        if (remaining === -2) {
            return 0;
        }
        return remaining === 0 ? 1 : remaining;
    } finally {
        redis.close();
    }
}

test('someone without a session goes to the staff address', async ({
    page,
}) => {
    await page.goto('/admin');
    await page.waitForURL(
        (address) =>
            address.origin === new URL(readSetting('DASHBOARD_ADDRESS')).origin,
    );
    await expect(page.locator('input[type="password"]')).toBeVisible();
});

test('the owner comes back signed in', async ({ content }) => {
    await expect(content.page).toHaveURL(siteAddress('/admin'));
    const answer = await content.ask('GET', '/users/me');
    expect(await answer.json()).toMatchObject({
        strategy: 'medusa-staff',
    });
});

test('a code works once and in its own browser only', async ({
    newVisitor,
    ownerPage,
}) => {
    const address = await holdCode(ownerPage);
    const stranger = await newVisitor();
    const refused = await stranger.goto(address);
    expect(refused?.status()).toBe(401);
    await expect(
        stranger.getByRole('heading', { name: 'Inloggen is niet gelukt' }),
    ).toBeVisible();
    const again = await ownerPage.goto(address);
    expect(again?.status()).toBe(200);
    await expect(ownerPage).toHaveURL(siteAddress('/admin'));
    const used = await ownerPage.goto(address);
    expect(used?.status()).toBe(401);
});

test('a code ends after a minute', async ({ ownerPage }) => {
    test.setTimeout(150_000);
    const address = await holdCode(ownerPage);
    const left = await secondsLeft(address);
    expect(left).toBeGreaterThan(0);
    expect(left).toBeLessThanOrEqual(CODE_LIVES_SECONDS);
    await expect
        .poll(() => secondsLeft(address), { timeout: 2 * left * 1000 })
        .toBe(0);
    expect((await ownerPage.goto(address))?.status()).toBe(401);
});

test('staff read that only the owner can change the content', async ({
    staffPage,
}) => {
    await staffPage.goto(siteAddress('/admin'));
    await expect(
        staffPage.getByRole('heading', { name: ONLY_OWNERS }),
    ).toBeVisible();
    const answer = await new ContentAdmin(staffPage).ask('GET', '/pages');
    expect(answer.status()).toBe(403);
});

test.describe('another owner', () => {
    test.describe.configure({ timeout: 240_000 });

    test.beforeEach(async ({ ownerPage, request }) => {
        const owner = await makePerson(request, Role.Owner);
        await ownerPage.context().clearCookies();
        await signInByCall(ownerPage, owner);
    });

    test('is refused at the next click after becoming staff', async ({
        browser,
        ownerPage,
    }) => {
        const extra = await ExtraOwner.invite(ownerPage);
        const page = await extra.openDashboard(browser);
        const content = new ContentAdmin(page);
        await content.signIn();
        await extra.becomeStaff();
        expect((await content.ask('GET', '/pages')).status()).toBe(403);
        await page.goto(siteAddress('/admin/collections/pages'));
        await expect(page.locator('input[type="password"]')).toBeVisible();
        await page.context().close();
        await extra.remove();
    });

    test('is refused at the next click after being removed', async ({
        browser,
        ownerPage,
    }) => {
        const extra = await ExtraOwner.invite(ownerPage);
        const page = await extra.openDashboard(browser);
        const content = new ContentAdmin(page);
        await content.signIn();
        await extra.remove();
        expect((await content.ask('GET', '/pages')).status()).toBe(403);
        await page.context().close();
    });

    test('is the one Payload shows after signing in on the same browser', async ({
        browser,
        ownerPage,
    }) => {
        const [first, second] = [
            await ExtraOwner.invite(ownerPage),
            await ExtraOwner.invite(ownerPage),
        ];
        const page = await first.openDashboard(browser);
        const content = new ContentAdmin(page);
        await content.signIn();
        const whoIsIn = async () =>
            JSON.stringify(
                await (await content.ask('GET', '/users/me')).json(),
            );
        expect(await whoIsIn()).toContain(first.name);
        await page.request.delete('/auth/session');
        expect(await whoIsIn()).not.toContain(first.name);
        await second.signInOn(page);
        await content.signIn();
        expect(await whoIsIn()).toContain(second.name);
        await page.context().close();
        await first.remove();
        await second.remove();
    });
});
