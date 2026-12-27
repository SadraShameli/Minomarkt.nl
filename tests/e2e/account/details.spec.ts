import { MessageKind } from '@minomarkt/shared/values/message-kinds';
import type { Page } from '@playwright/test';
import { z } from 'zod';

import {
    addEarlierOrders,
    expect,
    inMain,
    orderPage,
    test,
} from './customer-orders.ts';

const DETAILS = '/account/bewerken/';
const SAVED = 'Je gegevens zijn opgeslagen.';
const SMALLEST_SCREEN = 320;
const PAGES = [
    '/account/',
    '/account/adres/',
    '/account/adres/?nieuw=1',
    '/account/bestellingen/',
    DETAILS,
    '/account/loyaliteit/',
    '/account/verlanglijst/',
    '/account/voorkeuren/',
] as const;

const ACCOUNT_BLOCK = 'account-dashboard';
const Words = z
    .string()
    .nullish()
    .transform((text) => text ?? '');
const AccountBlock = z.object({ heading: Words, intro: Words });

function partsOutside(page: Page): Promise<string[]> {
    return page.getByRole('main').evaluate((main) => {
        const isInRow = (part: Element): boolean => {
            for (
                let place = part.parentElement;
                place !== null;
                place = place.parentElement
            ) {
                if (getComputedStyle(place).overflowX === 'auto') {
                    return true;
                }
            }
            return false;
        };
        return [
            ...main.querySelectorAll('a, button, h1, h2, h3, input, select'),
        ]
            .filter((part) => {
                const { left, right, width } = part.getBoundingClientRect();
                return (
                    width > 1 &&
                    (left < -1 || right > innerWidth + 1) &&
                    part.checkVisibility({ visibilityProperty: true }) &&
                    part.closest('[aria-hidden=true]') === null &&
                    !isInRow(part)
                );
            })
            .map((part) => `${part.tagName} ${part.textContent.trim()}`);
    });
}

test('the page block gives the account its heading and text', async ({
    account,
    page,
    pages,
}) => {
    const { blocks } = await pages.withBlock(ACCOUNT_BLOCK);
    const { heading: title, intro: text } = AccountBlock.parse(
        blocks.find(({ blockType }) => blockType === ACCOUNT_BLOCK),
    );
    await account.open();
    const main = page.getByRole('main');
    await expect(main).toContainText(title || 'Mijn account');
    await expect(main).toContainText(text);

    await account.makeAccount(MessageKind.SignInLinkNew);
    await account.open();
    await expect(
        main.getByRole('heading', { level: 1, name: /^Hallo, / }),
    ).toBeVisible();
    await expect(main).toContainText(text);
});

test('changed names are kept and greet the customer', async ({
    account,
    page,
}) => {
    await account.makeAccount(MessageKind.SignInLinkNew);
    await account.open(DETAILS);
    const main = page.getByRole('main');
    await main.getByLabel('Voornaam').fill('Noor');
    await main.getByLabel('Achternaam').fill('Voorbeeld');
    await main.getByLabel('Weergavenaam').fill('Noortje');
    await account.button('Wijzigingen opslaan').click();
    await expect(page.getByText(SAVED).first()).toBeVisible();
    await page.reload();
    await expect(main.getByLabel('Voornaam')).toHaveValue('Noor');
    await expect(main.getByLabel('Achternaam')).toHaveValue('Voorbeeld');
    await account.open();
    await expect(
        main.getByRole('heading', { level: 1, name: 'Hallo, Noortje' }),
    ).toBeVisible();
});

test('a name that is needed stops the saving and gets the focus', async ({
    account,
    page,
}) => {
    await account.makeAccount(MessageKind.SignInLinkNew);
    await account.open(DETAILS);
    const main = page.getByRole('main');
    await main.getByLabel('Voornaam').fill('');
    await main.getByLabel('Achternaam').fill('Voorbeeld');
    await main.getByLabel('Weergavenaam').fill('Noortje');
    await account.button('Wijzigingen opslaan').click();
    await expect(
        main.getByText('Voornaam is een verplicht veld.'),
    ).toBeVisible();
    await expect(main.getByLabel('Voornaam')).toBeFocused();
    await expect(main.getByLabel('Achternaam')).toHaveValue('Voorbeeld');
});

test('the address on this page becomes the default address', async ({
    account,
    page,
}) => {
    await account.makeAccount(MessageKind.SignInLinkNew);
    await account.open(DETAILS);
    const main = page.getByRole('main');
    for (const [label, value] of [
        ['Voornaam', 'Noor'],
        ['Achternaam', 'Voorbeeld'],
        ['Weergavenaam', 'Noor'],
        ['Telefoon', '0600000002'],
        ['Postcode', '1000 SS'],
        ['Nummer en toevoeging', '1'],
        ['Straat', 'Verzonnenlaan'],
        ['Plaats', 'Proefstad'],
    ] as const) {
        await main.getByLabel(label).fill(value);
    }
    await account.button('Wijzigingen opslaan').click();
    await expect(page.getByText(SAVED).first()).toBeVisible();
    await account.open('/account/adres/');
    await expect(main.getByText('Verzonnenlaan 1')).toBeVisible();
    await expect(main.getByText('Standaard', { exact: true })).toHaveCount(1);
});

for (const [name, way] of [
    ['inloggen', 'Ga verder'],
    ['adres', 'Naar je gegevens'],
    ['herstel', 'Neem contact op'],
] as const) {
    test(`a mail link with ${name} says it is over and goes on`, async ({
        page,
    }) => {
        await page.goto(
            `/account/link/open?${new URLSearchParams({ [name]: 'verzonnen' })}`,
        );
        await expect(page).toHaveURL(/\/account\/link\//);
        expect(page.url()).not.toContain('verzonnen');
        await expect(
            page.getByText(/^Deze\s+(?:inlog)?link\s/).first(),
        ).toBeVisible();
        await expect(inMain(page, way)).toBeVisible();
    });
}

test('every page fits a small screen and text twice as large', async ({
    account,
    orders,
    page,
}) => {
    const email = await account.makeAccount(MessageKind.SignInLinkNew);
    const order = await orders.place(email);
    await addEarlierOrders(page);
    const screen = page.viewportSize();
    if (screen === null) {
        throw new Error('This browser has no fixed screen.');
    }
    const height = Math.round(screen.height / 2);
    for (const width of [SMALLEST_SCREEN, Math.round(screen.width / 2)]) {
        await page.setViewportSize({ height, width });
        for (const address of [...PAGES, orderPage(order)]) {
            await page.goto(address);
            await expect(
                page.getByRole('main').getByRole('heading').first(),
            ).toBeVisible();
            const extra = await page.evaluate(
                () => document.documentElement.scrollWidth - innerWidth,
            );
            expect(extra, `${address} at ${width}`).toBeLessThanOrEqual(0);
            expect(await partsOutside(page), `${address} at ${width}`).toEqual(
                [],
            );
        }
    }
});
