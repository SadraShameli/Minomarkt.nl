import { MessageKind } from '@minomarkt/shared/values/message-kinds';
import type { Locator, Page } from '@playwright/test';

import { OrderSteps } from '../menu/order-steps.ts';
import { dishPage } from '../menu/shop-data.ts';
import type { AccountPage } from './account-page.ts';
import { expect, test } from './customer-orders.ts';

const ADDRESSES = '/account/adres/';
const SHORT_WAIT_MS = 1000;
const HOME = {
    label: 'Thuis',
    number: '1',
    postcode: '1000 SS',
    street: 'Verzonnenlaan',
} as const;
const WORK = {
    label: 'Werk',
    number: '22 b',
    postcode: '1000 SD',
    street: 'Bedachtestraat',
} as const;

type InventedAddress = typeof HOME | typeof WORK;

function field(page: Page, label: string): Locator {
    return page.getByRole('main').getByLabel(label);
}

function cardOf(page: Page, { label }: InventedAddress): Locator {
    return page
        .getByRole('main')
        .getByRole('listitem')
        .filter({ has: page.getByRole('heading', { name: label }) });
}

function defaultMarks(page: Page): Locator {
    return page.getByRole('main').getByText('Standaard', { exact: true });
}

async function fillIn(
    page: Page,
    { label, number, postcode, street }: InventedAddress,
): Promise<void> {
    for (const [name, value] of [
        ['Label', label],
        ['Voornaam', label === 'Thuis' ? 'Noor' : 'Bram'],
        ['Achternaam', 'Voorbeeld'],
        ['Telefoon', '0600000003'],
        ['Postcode', postcode],
        ['Nummer en toevoeging', number],
        ['Straat', street],
        ['Plaats', 'Proefstad'],
    ] as const) {
        await expect(async () => {
            await field(page, name).fill(value);
            await expect(field(page, name)).toHaveValue(value, {
                timeout: SHORT_WAIT_MS,
            });
        }).toPass();
    }
}

async function addAddress(
    account: AccountPage,
    address: InventedAddress,
    isDefault: boolean,
): Promise<void> {
    const { page } = account;
    await account.open(`${ADDRESSES}?nieuw=1`);
    await fillIn(page, address);
    if (isDefault) {
        await page
            .getByRole('checkbox', { name: 'Gebruik als standaardadres' })
            .click();
    }
    await account.button('Adres opslaan').click();
    await expect(page.getByText('Adres opgeslagen.').first()).toBeVisible();
    await expect(cardOf(page, address)).toBeVisible();
}

test('6.1 without a key nothing searches, and the fields are typed', async ({
    account,
    page,
}) => {
    await account.makeAccount(MessageKind.SignInLinkNew);
    await account.open(ADDRESSES);
    await expect(
        page.getByRole('heading', { name: 'Nog geen adressen' }),
    ).toBeVisible();
    await page
        .getByRole('main')
        .getByRole('link', { name: 'Nieuw adres' })
        .click();
    await field(page, 'Postcode').fill(HOME.postcode);
    await field(page, 'Nummer en toevoeging').fill(HOME.number);
    await fillIn(page, HOME);
    await expect(page.getByText(/Adressen zoeken/)).toHaveCount(0);
    await account.button('Adres opslaan').click();
    await expect(page.getByText('Adres opgeslagen.').first()).toBeVisible();
    const card = cardOf(page, HOME);
    for (const line of [
        'Noor Voorbeeld',
        'Verzonnenlaan 1',
        '1000 SS Proefstad',
    ]) {
        await expect(card).toContainText(line);
    }
});

test('6.2 a street that the browser filled in gives its number away', async ({
    account,
    page,
}) => {
    await account.makeAccount(MessageKind.SignInLinkNew);
    await account.open(`${ADDRESSES}?nieuw=1`);
    await expect(async () => {
        await field(page, 'Straat').evaluate((input: HTMLInputElement) => {
            const { set } =
                Object.getOwnPropertyDescriptor(
                    HTMLInputElement.prototype,
                    'value',
                ) ?? {};
            for (const text of ['', 'Verzonnenlaan 12a']) {
                set?.call(input, text);
                input.dispatchEvent(new Event('input', { bubbles: true }));
            }
        });
        await expect(field(page, 'Straat')).toHaveValue('Verzonnenlaan', {
            timeout: SHORT_WAIT_MS,
        });
        await expect(field(page, 'Nummer en toevoeging')).toHaveValue('12a', {
            timeout: SHORT_WAIT_MS,
        });
    }).toPass();
});

test('6.3 another default address leaves exactly one', async ({
    account,
    page,
}) => {
    await account.makeAccount(MessageKind.SignInLinkNew);
    await addAddress(account, HOME, true);
    await addAddress(account, WORK, false);
    await expect(defaultMarks(page)).toHaveCount(1);
    await page
        .getByRole('button', { name: 'Maak Werk het standaardadres' })
        .press('Enter');
    await expect(
        page.getByText('Standaardadres bijgewerkt.').first(),
    ).toBeVisible();
    for (const again of [false, true]) {
        if (again) {
            await page.reload();
        }
        await expect(defaultMarks(page)).toHaveCount(1);
        await expect(cardOf(page, WORK)).toContainText('Standaard');
    }
});

test('6.4 without a default the checkout uses the first address', async ({
    account,
    menu,
    page,
}) => {
    await account.makeAccount(MessageKind.SignInLinkNew);
    await addAddress(account, HOME, false);
    await addAddress(account, WORK, true);
    await page.getByRole('button', { name: 'Verwijder adres: Werk' }).click();
    const card = cardOf(page, WORK);
    await expect(card.getByText('Adres verwijderen?')).toBeVisible();
    await expect(card.getByRole('button', { name: 'Annuleren' })).toBeFocused();
    await card.getByRole('button', { name: 'Verwijderen' }).click();
    await expect(page.getByText('Adres verwijderd.').first()).toBeVisible();
    await expect(card).toHaveCount(0);
    await expect(cardOf(page, HOME)).toBeVisible();
    await expect(defaultMarks(page)).toHaveCount(0);

    const steps = new OrderSteps(page);
    await page.goto(dishPage(await menu.dish()));
    await steps.orderButton().click();
    await steps.cartHolds(1);
    await page.goto('/afrekenen/');
    const saved = page.getByRole('radiogroup', {
        name: 'Kies een opgeslagen adres',
    });
    await expect(saved.getByRole('radio').first()).toBeChecked();
    await expect(field(page, 'Voornaam')).toHaveValue('Noor');
});

test('an address can be changed, and a mistake is explained', async ({
    account,
    page,
}) => {
    await account.makeAccount(MessageKind.SignInLinkNew);
    await addAddress(account, HOME, false);
    await page.getByRole('link', { name: 'Bewerk adres: Thuis' }).click();
    await field(page, 'Postcode').fill('12');
    await account.button('Wijzigingen opslaan').press('Enter');
    await expect(
        page.getByText('Vul een postcode in zoals 1234 AB.'),
    ).toBeVisible();
    await expect(field(page, 'Postcode')).toBeFocused();
    await field(page, 'Postcode').fill('1000sd');
    await field(page, 'Straat').fill('Bedachtestraat');
    await account.button('Wijzigingen opslaan').press('Enter');
    await expect(page.getByText('Adres opgeslagen.').first()).toBeVisible();
    await expect(cardOf(page, HOME)).toContainText('Bedachtestraat 1');
    await expect(cardOf(page, HOME)).toContainText('1000 SD');
});

test('a typed address is not lost by cancelling or Back', async ({
    account,
    page,
}) => {
    await account.makeAccount(MessageKind.SignInLinkNew);
    await addAddress(account, HOME, false);
    await page.getByRole('link', { name: 'Bewerk adres: Thuis' }).click();
    const street = field(page, 'Straat');
    await street.fill('Bedachtestraat');
    const question = page.getByRole('alertdialog', {
        name: 'Weet je zeker dat je weg wilt?',
    });
    const cancel = page
        .getByRole('main')
        .getByRole('link', { name: 'Annuleren' });
    for (const leave of [
        () => cancel.press('Enter'),
        () => page.evaluate(() => window.history.back()),
    ]) {
        await leave();
        await question.getByRole('button', { name: 'Blijven' }).click();
        await expect(question).toBeHidden();
        await expect(street).toHaveValue('Bedachtestraat');
    }
    await cancel.press('Enter');
    await question.getByRole('button', { name: 'Toch weggaan' }).click();
    await expect(cardOf(page, HOME)).toBeVisible();
    await expect(question).toBeHidden();
});
