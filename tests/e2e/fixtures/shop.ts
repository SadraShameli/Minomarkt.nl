import { randomInt } from 'node:crypto';

import type { SiteSettings } from '@minomarkt/shared/shapes/site-settings';
import { Role } from '@minomarkt/shared/values/people';
import {
    type Browser,
    expect,
    type Page,
    test as base,
} from '@playwright/test';

import { keepInside } from './borders.ts';
import { type CatalogueMaker, signInMaker } from './catalogue-maker.ts';
import { FoundMenu } from './found-menu.ts';
import { FoundPages } from './found-pages.ts';
import { KeptMessages } from './messages.ts';
import { MolliePage } from './mollie.ts';
import { scrollAtOnce } from './ready.ts';
import { readSetting } from './settings.ts';
import { sessionFile } from './staff.ts';
import { openStore, type Store } from './store.ts';

interface Fixtures {
    make: CatalogueMaker;
    messages: KeptMessages;
    mollie: MolliePage;
    newVisitor: () => Promise<Page>;
    ownerPage: Page;
    staffPage: Page;
    store: Store;
}

interface WorkerFixtures {
    menu: FoundMenu;
    pages: FoundPages;
    settings: SiteSettings;
}

const PARTS_OF_ADDRESS = 3;
const HIGHEST_PART = 255;

export function inventVisitorAddress(): string {
    const parts = Array.from({ length: PARTS_OF_ADDRESS }, () =>
        randomInt(1, HIGHEST_PART),
    );
    return ['10', ...parts].join('.');
}

async function withStaffPage(
    browser: Browser,
    role: Role,
    use: (page: Page) => Promise<void>,
): Promise<void> {
    const context = await browser.newContext({
        baseURL: readSetting('DASHBOARD_ADDRESS'),
        storageState: sessionFile(role),
    });
    await scrollAtOnce(context);
    const refused = await keepInside(context, inventVisitorAddress());
    await use(await context.newPage());
    await context.close();
    expect(refused, 'the dashboard called nobody outside').toEqual([]);
}

export const test = base.extend<Fixtures, WorkerFixtures>({
    context: async ({ context }, use) => {
        await scrollAtOnce(context);
        const refused = await keepInside(context, inventVisitorAddress());
        await use(context);
        expect(refused, 'the site called nobody outside').toEqual([]);
    },
    make: async ({ playwright }, use) => {
        const request = await playwright.request.newContext();
        const make = await signInMaker(request);
        await use(make);
        const again = await playwright.request.newContext();
        await make.removeMade((await signInMaker(again)).page);
        await Promise.all([request.dispose(), again.dispose()]);
    },
    menu: [
        async ({ playwright }, use) => {
            const store = await openStore(playwright);
            const request = await playwright.request.newContext();
            const menu = new FoundMenu(store, request);
            await use(menu);
            await menu.removeMade();
            await request.dispose();
            await store.close();
        },
        { scope: 'worker' },
    ],
    messages: async ({}, use) => {
        await use(new KeptMessages());
    },
    mollie: async ({ page }, use) => {
        await use(new MolliePage(page));
    },
    newVisitor: async ({ browser }, use) => {
        const visits: {
            readonly close: () => Promise<void>;
            readonly refused: readonly string[];
        }[] = [];
        await use(async () => {
            const context = await browser.newContext();
            await scrollAtOnce(context);
            const refused = await keepInside(context, inventVisitorAddress());
            visits.push({ close: () => context.close(), refused });
            return context.newPage();
        });
        for (const { close, refused } of visits) {
            await close();
            expect(refused, 'the site called nobody outside').toEqual([]);
        }
    },
    pages: [
        async ({ playwright }, use) => {
            const request = await playwright.request.newContext({
                extraHTTPHeaders: { 'sec-fetch-site': 'same-origin' },
                storageState: sessionFile(Role.Owner),
            });
            await use(new FoundPages(request));
            await request.dispose();
        },
        { scope: 'worker' },
    ],
    settings: [
        async ({ playwright }, use) => {
            const store = await openStore(playwright);
            await use(await store.settings());
            await store.close();
        },
        { scope: 'worker' },
    ],
    ownerPage: async ({ browser }, use) => {
        await withStaffPage(browser, Role.Owner, use);
    },
    staffPage: async ({ browser }, use) => {
        await withStaffPage(browser, Role.Staff, use);
    },
    store: async ({ playwright }, use) => {
        const store = await openStore(playwright);
        await use(store);
        await store.close();
    },
});

export { expect } from '@playwright/test';
