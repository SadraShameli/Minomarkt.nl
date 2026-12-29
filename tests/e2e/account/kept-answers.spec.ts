import { MessageKind } from '@minomarkt/shared/values/message-kinds';
import type { Page } from '@playwright/test';

import { expect, test } from '../fixtures/shop.ts';
import { AccountPage } from './account-page.ts';
import { inMain } from './customer-orders.ts';

const ADDRESSES = '/account/adres/';
const CART = '/winkelmandje/';
const DETAILS = '/account/bewerken/';
const PRIVATE_ANSWER = /\/api\/account\/(\w+)/;
const NO_PAGE = 'about:blank';
const PAGE_AGAIN = 'rsc';

const ADDRESS = {
    'Nummer en toevoeging': '7',
    Plaats: 'Voorbeeldstad',
    Postcode: '1234 AB',
    Straat: 'Voorbeeldstraat',
};

function followQuestions(page: Page): string[] {
    const asked: string[] = [];
    page.on('request', (request) => {
        const { pathname } = new URL(request.url());
        const [, question] = PRIVATE_ANSWER.exec(pathname) ?? [];
        if (question !== undefined) {
            asked.push(question);
        } else if (
            pathname.startsWith('/account/') &&
            request.headers()[PAGE_AGAIN] !== undefined
        ) {
            asked.push('page');
        }
    });
    return asked;
}

async function fillAddress(page: Page): Promise<void> {
    const main = page.getByRole('main');
    for (const [label, value] of Object.entries(ADDRESS)) {
        await main.getByLabel(label).first().fill(value);
    }
}

test('a page of the account asks once who it is, and nothing else', async ({
    messages,
    page,
}) => {
    const account = new AccountPage(page, messages);
    await account.makeAccount(MessageKind.SignInLinkNew);
    await page.goto(NO_PAGE);
    const asked = followQuestions(page);
    const known = page.waitForResponse('**/api/account/visitor');
    await account.open(ADDRESSES);
    await known;
    await page.waitForLoadState('networkidle');
    expect(asked).toEqual(['visitor']);
});

test('the cart of a customer asks once who it is', async ({
    messages,
    page,
}) => {
    const account = new AccountPage(page, messages);
    await account.makeAccount(MessageKind.SignInLinkNew);
    await page.goto(NO_PAGE);
    const asked = followQuestions(page);
    const known = page.waitForResponse('**/api/account/visitor');
    await page.goto(CART);
    await known;
    await page.waitForLoadState('networkidle');
    expect(asked.filter((question) => question === 'visitor')).toHaveLength(1);
});

test('a saved address renews the addresses, not the page', async ({
    messages,
    page,
}) => {
    const account = new AccountPage(page, messages);
    await account.makeAccount(MessageKind.SignInLinkNew);
    await account.open(ADDRESSES);
    await inMain(page, 'Nieuw adres').click();
    await expect(page).toHaveURL(/\?nieuw=1$/);
    await fillAddress(page);
    const asked = followQuestions(page);
    await account.button('Adres opslaan').click();
    await expect(page.getByRole('main').locator('address')).toHaveCount(1);
    await expect(page).toHaveURL(/\/account\/adres\/$/);
    expect(asked.filter((question) => question !== 'visitor')).toEqual([
        'addresses',
    ]);
    await page.goBack();
    await expect(page.getByLabel('Postcode').first()).toBeVisible();
});

test('nothing of a customer comes back with Back after signing out', async ({
    messages,
    page,
}) => {
    const account = new AccountPage(page, messages);
    const email = await account.makeAccount(MessageKind.SignInLinkNew);
    await account.open(DETAILS);
    await expect(account.email).toHaveValue(email);
    await account.signOut();
    await page.goBack();
    await expect(account.button('Ga verder')).toBeVisible();
    await expect(account.email).not.toHaveValue(email);
});

test('a page of somebody before hides before the shop answers', async ({
    messages,
    page,
}) => {
    const account = new AccountPage(page, messages);
    await account.makeAccount(MessageKind.SignInLinkNew);
    await account.open(ADDRESSES);
    const other = new AccountPage(await page.context().newPage(), messages);
    await other.open();
    await other.signOut();
    await other.makeAccount(MessageKind.SignInLinkNew);
    const answer = Promise.withResolvers<undefined>();
    await page.route('**/api/account/visitor', async (route) => {
        await answer.promise;
        await route.continue();
    });
    await page.evaluate(() => window.dispatchEvent(new Event('focus')));
    await expect(page.locator('html')).toBeHidden();
    answer.resolve(undefined);
    await expect(page.getByRole('main').locator('h1')).toBeVisible();
});

test('a stranger gets no answer that belongs to one person', async ({
    messages,
    page,
}) => {
    await new AccountPage(page, messages).makeAccount(
        MessageKind.SignInLinkNew,
    );
    const answer = await page.request.get('/api/account/details', {
        headers: { 'x-page-person': 'cus_somebody_else' },
    });
    expect(answer.status()).toBe(409);
    expect(await answer.text()).toBe('');
});
