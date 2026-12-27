import { randomUUID } from 'node:crypto';

import { Role } from '@minomarkt/shared/values/people';
import type { Page } from '@playwright/test';
import { z } from 'zod';

import {
    askQuestion,
    dashboard,
    doConfirmed,
    makePerson,
    signInByCall,
} from '../access/own-staff.ts';
import { expect, test } from '../fixtures/shop.ts';
import { dishPage, ONE_PROJECT } from '../menu/shop-data.ts';
import { CheckoutPage } from './checkout-page.ts';

const PAGE = '/afrekenen/testbestelling/';
const PASS = '/admin/shop/ordering/pass';
const SWITCH = '/admin/shop/ordering';
const PASS_COOKIE = '__Host-mino_order_pass';
const OFF = 'Online bestellen staat op dit moment uit.';
const DISH = 'taart-honingraat';
const LONGEST_CACHE_MS = 75_000;

const Link = z.object({ address: z.string() });

async function makeLink(owner: Page): Promise<string> {
    const { code } = await askQuestion(owner, PASS);
    const answer = await owner.request.post(dashboard(PASS), {
        data: { confirmation: code },
    });
    const { pathname, search } = new URL(
        Link.parse(await answer.json()).address,
        dashboard('/'),
    );
    return `${pathname}${search}`;
}

async function hasPass(page: Page): Promise<boolean> {
    const cookies = await page.context().cookies();
    return cookies.some(({ name, value }) => name === PASS_COOKIE && value);
}

async function start(page: Page, link: string): Promise<void> {
    await page.goto(link);
    await expect(
        page.getByText('Je kunt nu één testbestelling plaatsen.'),
    ).toBeVisible();
    expect(await hasPass(page)).toBe(false);
    await page.getByRole('button', { name: 'Naar de gerechten' }).click();
    await page.waitForURL('**/producten/');
    expect(await hasPass(page)).toBe(true);
}

function orderButton(page: Page) {
    return page.getByRole('main').getByRole('button', { name: /^Bestellen/ });
}

test.describe('while ordering is off', () => {
    test.describe.configure({ mode: 'serial', timeout: 180_000 });
    test.skip(
        ({}, { project }) => project.name !== ONE_PROJECT,
        'Ordering is off for the whole shop, so one browser does this.',
    );

    let owner: Page;

    test.beforeAll(async ({ browser, playwright }) => {
        const request = await playwright.request.newContext();
        const context = await browser.newContext({ ignoreHTTPSErrors: true });
        owner = await context.newPage();
        await signInByCall(owner, await makePerson(request, Role.Owner));
        await request.dispose();
        await doConfirmed(owner, SWITCH, { on: false });
    });

    test.afterAll(async () => {
        await doConfirmed(owner, SWITCH, { on: true });
        await owner.context().close();
    });

    test('a code that is wrong or missing says that ordering is off', async ({
        page,
    }) => {
        for (const address of [`${PAGE}?code=${randomUUID()}`, PAGE]) {
            await page.goto(address);
            await expect(page.getByRole('main')).toContainText(OFF);
            await expect(
                page.getByRole('button', { name: 'Naar de gerechten' }),
            ).toHaveCount(0);
        }
        expect(await hasPass(page)).toBe(false);
    });

    test('an older code stops when a new one is made', async ({ page }) => {
        const older = await makeLink(owner);
        await makeLink(owner);
        await page.goto(older);
        await expect(page.getByRole('main')).toContainText(OFF);
    });

    test('one browser orders once, and nobody else can', async ({
        newVisitor,
        page,
    }) => {
        const other = await newVisitor();
        await expect(async () => {
            await other.goto(dishPage(DISH));
            await expect(orderButton(other)).toHaveCount(0);
        }).toPass({ timeout: LONGEST_CACHE_MS });

        const link = await makeLink(owner);
        await start(page, link);
        const checkout = new CheckoutPage(page);
        await checkout.start(DISH);
        await page.reload();
        await expect(checkout.submit).toBeVisible();
        await checkout.fill();
        await checkout.place();
        await checkout.isReceived();
        expect(await hasPass(page)).toBe(false);

        await page.goto(link);
        await expect(page.getByRole('main')).toContainText(OFF);
        await page.goto(dishPage(DISH));
        await expect(orderButton(page)).toHaveCount(0);

        await other.goto('/afrekenen/');
        await expect(other.getByRole('main')).not.toContainText(
            'Bestellen en betalen',
        );
    });

    test('the pass and its page stay out of caches and Google', async ({
        page,
    }) => {
        const answer = await page.goto(await makeLink(owner));
        expect(answer?.headers()['cache-control']).toContain('no-store');
        await expect(page.locator('meta[name=robots]')).toHaveAttribute(
            'content',
            /noindex/,
        );
        await expect(page.locator('meta[name=referrer]')).toHaveAttribute(
            'content',
            'strict-origin',
        );
    });
});
