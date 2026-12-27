import { randomInt } from 'node:crypto';

import {
    type Browser,
    expect,
    type Page,
    test as base,
} from '@playwright/test';

import { keepInside } from './borders.ts';
import { KeptMessages } from './messages.ts';
import { MolliePage } from './mollie.ts';
import { readSetting } from './settings.ts';
import { sessionFile, StaffPerson } from './staff.ts';

interface Fixtures {
    messages: KeptMessages;
    mollie: MolliePage;
    newVisitor: () => Promise<Page>;
    ownerPage: Page;
    staffPage: Page;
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
    person: StaffPerson,
    use: (page: Page) => Promise<void>,
): Promise<void> {
    const context = await browser.newContext({
        baseURL: readSetting('DASHBOARD_ADDRESS'),
        storageState: sessionFile(person),
    });
    const refused = await keepInside(context, inventVisitorAddress());
    await use(await context.newPage());
    await context.close();
    expect(refused, 'the dashboard called nobody outside').toEqual([]);
}

export const test = base.extend<Fixtures>({
    context: async ({ context }, use) => {
        const refused = await keepInside(context, inventVisitorAddress());
        await use(context);
        expect(refused, 'the site called nobody outside').toEqual([]);
    },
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
            const refused = await keepInside(context, inventVisitorAddress());
            visits.push({ close: () => context.close(), refused });
            return context.newPage();
        });
        for (const { close, refused } of visits) {
            await close();
            expect(refused, 'the site called nobody outside').toEqual([]);
        }
    },
    ownerPage: async ({ browser }, use) => {
        await withStaffPage(browser, StaffPerson.Owner, use);
    },
    staffPage: async ({ browser }, use) => {
        await withStaffPage(browser, StaffPerson.Staff, use);
    },
});

export { expect } from '@playwright/test';
