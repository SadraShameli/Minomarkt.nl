import { BrowserEventName } from '@minomarkt/shared/shapes/measuring';
import { MessageKind } from '@minomarkt/shared/values/message-kinds';
import type { Locator, Page } from '@playwright/test';

import { customers } from '../../../infra/start-data/data/customers.ts';
import { AccountPage } from '../account/account-page.ts';
import { readSetting } from '../fixtures/settings.ts';
import { dishOf, dishPage, packageOf } from '../menu/shop-data.ts';
import {
    fillContact,
    formWith,
    inventName,
    sendContact,
} from '../requests/requests.ts';
import { expect, test } from './measuring-test.ts';
import {
    addDish,
    chooseBefore,
    DISH,
    EVERYTHING,
    fillCheckout,
    makeAccount,
    openCheckout,
    SETTLED_MS,
    type Visit,
} from './visit.ts';

const GOOD_COUPON = 'PROEF5';
const OLD_COUPON = 'PROEFOUD';
const COUPON_OF_OTHERS = 'PROEFVRIEND';
const CONTACT_FORM = { form_id: 2, form_name: 'Stuur een bericht' };
const HEART = 'Bewaar in verlanglijst';
const WIDEST_MOBILE = 768;
const DECIMALS = 4;

const dish = dishOf(DISH);

function euros(cents: number): number {
    return cents / 100;
}

function itemOf(quantity = 1) {
    return {
        item_id: expect.stringMatching(/./),
        item_name: dish.name,
        price: euros(dish.priceCents),
        quantity,
    };
}

function shopDetails(quantity = 1) {
    return {
        ecommerce: {
            currency: 'EUR',
            items: [itemOf(quantity)],
            value: euros(dish.priceCents * quantity),
        },
    };
}

function listDetails(items: unknown) {
    return {
        ecommerce: { currency: 'EUR', item_list_name: 'catalogue', items },
    };
}

function listedItem() {
    return {
        ...itemOf(),
        index: expect.any(Number),
        item_list_name: 'catalogue',
    };
}

function cardOf(page: Page): Locator {
    return page
        .getByRole('main')
        .locator('[data-slot=card]')
        .filter({
            has: page.getByRole('link', { exact: true, name: dish.name }),
        })
        .first();
}

async function openCartWithDish(page: Page): Promise<Locator> {
    await addDish(page);
    await page.goto('/cart/');
    const main = page.getByRole('main');
    await expect(main.getByText(dish.name).first()).toBeVisible();
    return main;
}

async function useCoupon(page: Page, code: string): Promise<Locator> {
    const main = await openCartWithDish(page);
    await main.getByRole('textbox', { name: 'Kortingscode' }).fill(code);
    await main.getByRole('button', { name: 'Toepassen' }).click();
    return main;
}

async function pressHeart(visit: Visit, times: number): Promise<void> {
    await makeAccount(visit, MessageKind.SignInLinkNew);
    const { page } = visit;
    await page.goto(dishPage(DISH));
    const heart = page
        .locator('[data-slot=panels] > section')
        .first()
        .getByRole('button', { name: HEART });
    for (let turn = 1; turn <= times; turn += 1) {
        await heart.press('Enter');
        await expect(heart).toHaveAttribute(
            'aria-pressed',
            String(turn % 2 === 1),
        );
        await page.waitForTimeout(SETTLED_MS);
    }
}

const MOMENTS: Readonly<
    Record<BrowserEventName, (visit: Visit) => Promise<unknown>>
> = {
    [BrowserEventName.AddPaymentInfo]: async ({ page }) => {
        const main = await openCheckout(page);
        await main.getByRole('radio', { name: 'Contant bij afhalen' }).click();
        await main.getByRole('checkbox', { name: /^Ik begrijp/ }).click();
        await main
            .getByRole('button', { name: 'Bestellen en betalen bij afhalen' })
            .click();
        await page.waitForURL(/\/afrekenen\/order-received\//);
        const { ecommerce } = shopDetails();
        return [{ ecommerce: { ...ecommerce, payment_type: 'cod' } }];
    },
    [BrowserEventName.AddToCart]: async ({ page }) => {
        await addDish(page, 2);
        return [shopDetails(2)];
    },
    [BrowserEventName.AddToWishlist]: async (visit) => {
        await pressHeart(visit, 1);
        return [shopDetails()];
    },
    [BrowserEventName.BeginCheckout]: async ({ page }) => {
        await openCheckout(page);
        return [shopDetails()];
    },
    [BrowserEventName.CheckoutRejected]: async ({ page }) => {
        await useCoupon(page, COUPON_OF_OTHERS);
        const main = await fillCheckout(page);
        await main.getByLabel('E-mailadres').fill('gast@example.test');
        await main.getByRole('radio', { name: 'Contant bij afhalen' }).click();
        await main.getByRole('checkbox', { name: /^Ik begrijp/ }).click();
        await main
            .getByRole('button', { name: 'Bestellen en betalen bij afhalen' })
            .click();
        await expect(
            page.getByText(/geldig e-mailadres in om kortingscode/).first(),
        ).toBeVisible();
        return [{ reason: 'other' }];
    },
    [BrowserEventName.CouponApplied]: async ({ page }) => {
        const main = await useCoupon(page, GOOD_COUPON);
        await expect(
            main.getByRole('list', { name: 'Kortingscode' }),
        ).toContainText(GOOD_COUPON);
        return [{}];
    },
    [BrowserEventName.CouponRejected]: async ({ page }) => {
        const main = await useCoupon(page, OLD_COUPON);
        await expect(
            main.getByRole('textbox', { name: 'Kortingscode' }),
        ).toHaveAttribute('aria-invalid', 'true');
        return [{}];
    },
    [BrowserEventName.DeliveryClick]: async ({ page }) => {
        await page.goto('/producten/');
        const opened = page.context().waitForEvent('page');
        await page
            .locator('[data-delivery-place="catalogue"]')
            .locator('visible=true')
            .first()
            .click();
        await (await opened).close();
        return [{ placement: 'catalogue' }];
    },
    [BrowserEventName.FilterMenu]: async ({ page }) => {
        await page.goto('/menu/');
        const label = page
            .getByRole('group', { name: 'Toon alleen' })
            .getByRole('button', { name: 'Vegetarisch' });
        await label.click();
        await expect(label).toHaveAttribute('aria-pressed', 'true');
        await page.waitForTimeout(SETTLED_MS);
        await label.click();
        await expect(label).toHaveAttribute('aria-pressed', 'false');
        return [{ facet_name: 'menu_label', facet_value: 'vegetarian' }];
    },
    [BrowserEventName.FormError]: async ({ page }) => {
        await fillContact(page);
        const form = formWith(page, 'Versturen');
        await form.getByRole('button', { name: 'Versturen' }).click();
        await expect(
            form.getByText('Naam is een verplicht veld.'),
        ).toBeVisible();
        return [CONTACT_FORM];
    },
    [BrowserEventName.GenerateLead]: async ({ page }) => {
        await sendContact(page, { name: inventName() });
        return [CONTACT_FORM];
    },
    [BrowserEventName.Login]: async ({ messages, page }) => {
        const noor = customers.find(({ key }) => key === 'noor');
        await new AccountPage(page, messages).signIn(
            noor?.email ?? '',
            readSetting('LOCAL_CUSTOMER_PASSWORD'),
        );
        return [{}];
    },
    [BrowserEventName.RemoveFromCart]: async ({ page }) => {
        const main = await openCartWithDish(page);
        await main
            .getByRole('button', { name: /^Verwijder/ })
            .first()
            .click();
        await expect(
            page.getByRole('button', { name: 'Ongedaan maken' }).first(),
        ).toBeVisible();
        return [shopDetails()];
    },
    [BrowserEventName.RemoveFromWishlist]: async (visit) => {
        await pressHeart(visit, 2);
        return [shopDetails()];
    },
    [BrowserEventName.ReviewSubmit]: async ({ page }) => {
        await page.goto(dishPage(DISH));
        const form = page.getByRole('form', {
            name: 'Schrijf een beoordeling',
        });
        await form.getByRole('radio', { name: '4 sterren' }).click();
        await form.getByLabel('Wat vond je ervan?').fill(inventName());
        await form.getByLabel('Naam').fill('Verzonnen Gast');
        await form.getByLabel('E-mailadres').fill('gast@example.test');
        await form
            .getByRole('button', { name: 'Beoordeling versturen' })
            .click();
        await expect(
            page.getByText(/^Bedankt voor je beoordeling!/),
        ).toBeVisible();
        return [{}];
    },
    [BrowserEventName.Search]: async ({ page }) => {
        await page.goto('/menu/');
        const field = page
            .getByRole('main')
            .getByRole('searchbox', { name: 'Zoek een gerecht' });
        await field.pressSequentially('Burger');
        await page.waitForTimeout(SETTLED_MS);
        await field.fill('gast@example.test');
        await page.waitForTimeout(SETTLED_MS);
        return [{ search_term: 'burger' }];
    },
    [BrowserEventName.SelectItem]: async ({ page }) => {
        await page.goto('/producten/');
        await cardOf(page)
            .getByRole('link', { exact: true, name: dish.name })
            .click();
        return [listDetails([listedItem()])];
    },
    [BrowserEventName.SelectPickupSlot]: async ({ page }) => {
        const main = await openCheckout(page);
        const time = main.getByRole('combobox', { name: /^Tijdstip/ });
        const present = await time.inputValue();
        const other = await time
            .locator('option:not([disabled])')
            .evaluateAll(
                (options, chosen) =>
                    options
                        .map((option) => option.getAttribute('value'))
                        .find((value) => value !== chosen),
                present,
            );
        await time.selectOption(other ?? '');
        return [{}];
    },
    [BrowserEventName.SignUp]: async (visit) => {
        await makeAccount(visit, MessageKind.SignInLinkNew);
        return [{}];
    },
    [BrowserEventName.ViewCart]: async ({ page }) => {
        await openCartWithDish(page);
        return [shopDetails()];
    },
    [BrowserEventName.ViewItem]: async ({ page }) => {
        await page.goto(dishPage(DISH));
        return [shopDetails()];
    },
    [BrowserEventName.ViewItemList]: async ({ page }) => {
        await page.goto('/producten/');
        await cardOf(page).scrollIntoViewIfNeeded();
        return expect.arrayContaining([
            listDetails(expect.arrayContaining([listedItem()])),
        ]);
    },
    [BrowserEventName.WebVital]: async ({ page }) => {
        await page.goto('/');
        const { width = 0 } = page.viewportSize() ?? {};
        return expect.arrayContaining([
            {
                device_type: width < WIDEST_MOBILE ? 'mobile' : 'desktop',
                metric_delta: expect.any(Number),
                metric_id: expect.any(String),
                metric_name: 'TTFB',
                metric_rating: expect.stringMatching(
                    /^(?:good|needs-improvement|poor)$/,
                ),
                metric_value: expect.any(Number),
                navigation_type: 'navigate',
                page_type: 'home',
            },
        ]);
    },
};

test.describe('5.1 each event is sent once, with its details', () => {
    for (const name of Object.values(BrowserEventName)) {
        test(name, async ({ context, messages, page, services }) => {
            test.slow();
            await chooseBefore(context, EVERYTHING);
            const expected = await MOMENTS[name]({ messages, page, services });
            await expect
                .poll(() => services.detailsOf(name), {
                    message: `no part of the site calls ${name}, or with other details`,
                })
                .toEqual(expected);
            await page.waitForTimeout(SETTLED_MS);
            expect(services.detailsOf(name), `${name} came again`).toEqual(
                expected,
            );
        });
    }
});

test('5.1 a dish is counted once per list', async ({
    context,
    page,
    services,
}) => {
    await chooseBefore(context, EVERYTHING);
    await page.goto('/producten/');
    await cardOf(page).scrollIntoViewIfNeeded();
    await page.waitForTimeout(SETTLED_MS);
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.waitForTimeout(SETTLED_MS);
    await cardOf(page).scrollIntoViewIfNeeded();
    await page.waitForTimeout(SETTLED_MS);
    const lists = JSON.stringify(services.detailsOf('view_item_list'));
    expect(lists.split(`"item_name":"${dish.name}"`)).toHaveLength(2);
});

test('5.1 page speed has at most four decimals, and no FCP', async ({
    context,
    page,
    services,
}) => {
    await chooseBefore(context, EVERYTHING);
    await page.goto('/');
    await page.getByRole('heading', { level: 1 }).click();
    await page.goto('/over-ons/');
    await expect
        .poll(() => services.detailsOf('web_vital').length)
        .toBeGreaterThan(0);
    for (const details of services.detailsOf('web_vital')) {
        const { metric_name, metric_value } = details as {
            readonly metric_name: string;
            readonly metric_value: number;
        };
        expect(['TTFB', 'LCP', 'CLS', 'INP']).toContain(metric_name);
        expect(Number(metric_value.toFixed(DECIMALS))).toBe(metric_value);
    }
});

test('5.2 a package is one item with its own number', async ({
    context,
    page,
    services,
}) => {
    const { address, name } = packageOf('duo');
    await chooseBefore(context, EVERYTHING);
    await page.goto(`/pakketten/${address}/`);
    const opener = page
        .getByRole('main')
        .getByRole('button', { name: 'Stel samen' })
        .first();
    const next = page
        .getByRole('group', { name: 'Aantal pakketten' })
        .locator('xpath=ancestor::form')
        .locator('button[type=submit]');
    await expect(opener.or(next).first()).toBeVisible();
    if (!(await next.isVisible())) {
        await opener.click();
    }
    const added = page.getByText(/toegevoegd aan winkelmandje/).first();
    await expect(async () => {
        if (!(await added.isVisible())) {
            await next.click();
        }
        await expect(added).toBeVisible({ timeout: SETTLED_MS });
    }).toPass();
    await expect
        .poll(() => services.detailsOf('add_to_cart'))
        .toEqual([
            {
                ecommerce: {
                    currency: 'EUR',
                    items: [
                        {
                            item_id: expect.stringMatching(/^bundle_./),
                            item_name: name,
                            price: expect.any(Number),
                            quantity: 1,
                        },
                    ],
                    value: expect.any(Number),
                },
            },
        ]);
});

test('5.3 a filter is no page, and another page is one', async ({
    context,
    page,
    services,
}) => {
    const views = () =>
        services.hits
            .filter(({ name }) => name === 'page_view')
            .map(({ page: address }) => new URL(address).pathname);
    await chooseBefore(context, EVERYTHING);
    await page.goto('/menu/');
    await expect.poll(views).toEqual(['/menu/']);
    await page
        .getByRole('group', { name: 'Toon alleen' })
        .getByRole('button', { name: 'Vegetarisch' })
        .click();
    await expect(page).toHaveURL(/\/menu\/\?/);
    await page.waitForTimeout(SETTLED_MS);
    expect(views()).toEqual(['/menu/']);

    await page.evaluate(() => Reflect.set(window, 'isSameLoad', true));
    await page
        .getByRole('contentinfo')
        .getByRole('link', { name: 'Cookiebeleid' })
        .first()
        .click();
    await expect(page).toHaveURL(/\/cookiebeleid\/$/);
    expect(
        await page.evaluate(() => Reflect.get(window, 'isSameLoad') === true),
    ).toBe(true);
    await expect.poll(views).toEqual(['/menu/', '/cookiebeleid/']);
    await page.goBack();
    await expect.poll(views).toEqual(['/menu/', '/cookiebeleid/', '/menu/']);
    await page.waitForTimeout(SETTLED_MS);
    expect(views()).toHaveLength(3);
});
