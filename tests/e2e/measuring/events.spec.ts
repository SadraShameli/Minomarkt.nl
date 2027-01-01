import type { Dish } from '@minomarkt/shared/shapes/catalogue';
import { BrowserEventName } from '@minomarkt/shared/values/measuring';
import { MessageKind } from '@minomarkt/shared/values/message-kinds';
import type { Locator, Page } from '@playwright/test';

import { AccountPage, inventPassword } from '../account/account-page.ts';
import { makeCoupon, makeExpiredCoupon } from '../cart/discount-steps.ts';
import { openReady } from '../fixtures/ready.ts';
import { searchPage } from '../menu/catalogue-steps.ts';
import { dishPage, packagePage } from '../menu/shop-data.ts';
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
    EVERYTHING,
    fillCheckout,
    letTimePass,
    makeAccount,
    openCheckout,
    type Visit,
} from './visit.ts';

const CONTACT_FORM = { form_id: 2, form_name: expect.stringMatching(/./) };
const HEART = /^Bewaar .+ in verlanglijst$/;
const WIDEST_MOBILE = 768;
const DECIMALS = 4;
const ADDED_WITHIN_MS = 1500;

function euros(cents: number): number {
    return cents / 100;
}

function centsOf({ priceCents }: Dish): number {
    return priceCents ?? 0;
}

function itemOf(dish: Dish, quantity = 1) {
    return {
        item_id: expect.stringMatching(/./),
        item_name: dish.name,
        price: euros(centsOf(dish)),
        quantity,
    };
}

function shopDetails(dish: Dish, quantity = 1) {
    return {
        ecommerce: {
            currency: 'EUR',
            items: [itemOf(dish, quantity)],
            value: euros(centsOf(dish) * quantity),
        },
    };
}

function listDetails(items: unknown) {
    return {
        ecommerce: { currency: 'EUR', item_list_name: 'catalogue', items },
    };
}

function listedItem(dish: Dish) {
    return {
        ...itemOf(dish),
        index: expect.any(Number),
        item_list_name: 'catalogue',
    };
}

function cardOf(page: Page, dish: Dish): Locator {
    return page
        .getByRole('main')
        .locator('[data-slot=card]')
        .filter({
            has: page.getByRole('link', { exact: true, name: dish.name }),
        })
        .first();
}

async function isObserved(card: Locator): Promise<void> {
    await card.evaluate(
        (element) =>
            new Promise<void>((resolve) => {
                const observer = new IntersectionObserver(() => {
                    observer.disconnect();
                    resolve();
                });
                observer.observe(element);
            }),
    );
}

async function openCartWithDish(page: Page, dish: Dish): Promise<Locator> {
    await addDish(page, dish);
    await page.goto('/winkelmandje/');
    const main = page.getByRole('main');
    await expect(main.getByText(dish.name).first()).toBeVisible();
    return main;
}

async function enterCoupon(
    { dish, page }: Visit,
    code: string,
): Promise<Locator> {
    const main = await openCartWithDish(page, dish);
    await main.getByRole('textbox', { name: 'Kortingscode' }).fill(code);
    await main.getByRole('button', { name: 'Toepassen' }).click();
    return main;
}

async function pressHeart(visit: Visit, times: number): Promise<void> {
    await makeAccount(visit, MessageKind.SignInLinkNew);
    const { dish, page, services } = visit;
    const countChanges = () =>
        services.detailsOf(BrowserEventName.AddToWishlist).length +
        services.detailsOf(BrowserEventName.RemoveFromWishlist).length;
    await page.goto(dishPage(dish));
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
        await expect.poll(countChanges).toBe(turn);
    }
}

const MOMENTS: Readonly<
    Record<BrowserEventName, (visit: Visit) => Promise<unknown>>
> = {
    [BrowserEventName.AddPaymentInfo]: async ({ dish, page }) => {
        const main = await openCheckout(page, dish);
        await main.getByRole('radio', { name: 'Contant bij afhalen' }).click();
        await main.getByRole('checkbox', { name: /^Ik begrijp/ }).click();
        await main
            .getByRole('button', { name: 'Bestellen en betalen bij afhalen' })
            .click();
        await page.waitForURL(/\/afrekenen\/bestelling-ontvangen\//);
        const { ecommerce } = shopDetails(dish);
        return [{ ecommerce: { ...ecommerce, payment_type: 'cod' } }];
    },
    [BrowserEventName.AddToCart]: async ({ dish, page }) => {
        await addDish(page, dish, 2);
        return [shopDetails(dish, 2)];
    },
    [BrowserEventName.AddToWishlist]: async (visit) => {
        await pressHeart(visit, 1);
        return [shopDetails(visit.dish)];
    },
    [BrowserEventName.BeginCheckout]: async ({ dish, page }) => {
        await openCheckout(page, dish);
        return [shopDetails(dish)];
    },
    [BrowserEventName.CheckoutRejected]: async (visit) => {
        const { page } = visit;
        const code = await makeCoupon(visit.owner, {
            conditions: { allowedEmails: ['*@example.com'] },
        });
        await enterCoupon(visit, code);
        const main = await fillCheckout(page);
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
    [BrowserEventName.CouponApplied]: async (visit) => {
        const code = await makeCoupon(visit.owner);
        const main = await enterCoupon(visit, code);
        await expect(
            main.getByRole('list', { name: 'Kortingscode' }),
        ).toContainText(code);
        return [{}];
    },
    [BrowserEventName.CouponRejected]: async (visit) => {
        const code = await makeExpiredCoupon(visit.owner);
        const main = await enterCoupon(visit, code);
        await expect(
            main.getByRole('textbox', { name: 'Kortingscode' }),
        ).toHaveAttribute('aria-invalid', 'true');
        return [{}];
    },
    [BrowserEventName.DeliveryClick]: async ({ page }) => {
        await openReady(page, '/producten/');
        const opened = page.context().waitForEvent('page');
        await page
            .locator('[data-delivery-place="catalogue"]')
            .locator('visible=true')
            .first()
            .click();
        await (await opened).close();
        return [{ placement: 'catalogue' }];
    },
    [BrowserEventName.FilterMenu]: async ({ page, services }) => {
        await openReady(page, '/menu/');
        const label = page
            .getByRole('group', { name: 'Toon alleen' })
            .getByRole('button', { name: 'Vegetarisch' });
        await label.click();
        await expect(label).toHaveAttribute('aria-pressed', 'true');
        await expect
            .poll(() => services.detailsOf(BrowserEventName.FilterMenu))
            .toHaveLength(1);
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
        const account = new AccountPage(page, messages);
        const email = await account.makeAccount(MessageKind.SignInLinkNew);
        const password = inventPassword();
        await account.choosePassword(
            MessageKind.PasswordReset,
            email,
            password,
        );
        await account.open();
        await account.signOut();
        await account.signIn(email, password);
        return [{}];
    },
    [BrowserEventName.RemoveFromCart]: async ({ dish, page }) => {
        const main = await openCartWithDish(page, dish);
        await main
            .getByRole('button', { name: /^Verwijder/ })
            .first()
            .click();
        await expect(
            page.getByRole('button', { name: 'Ongedaan maken' }).first(),
        ).toBeVisible();
        return [shopDetails(dish)];
    },
    [BrowserEventName.RemoveFromWishlist]: async (visit) => {
        await pressHeart(visit, 2);
        return [shopDetails(visit.dish)];
    },
    [BrowserEventName.ReviewSubmit]: async ({ dish, page }) => {
        await openReady(page, dishPage(dish));
        await page.locator('#reviews').evaluate((reviews) => {
            reviews.scrollIntoView({ behavior: 'instant' });
        });
        const form = page.getByRole('form', {
            name: 'Schrijf een beoordeling',
        });
        await form.getByRole('radio', { name: '4 sterren' }).press('Space');
        await form.getByLabel('Wat vond je ervan?').fill(inventName());
        await form.getByLabel('Naam').fill('Verzonnen Gast');
        await form.getByLabel('E-mailadres').fill('gast@example.test');
        await form
            .getByRole('button', { name: 'Beoordeling versturen' })
            .press('Enter');
        await expect(
            page.getByText(/^Bedankt voor je beoordeling!/),
        ).toBeVisible();
        return [{}];
    },
    [BrowserEventName.Search]: async ({ page, services }) => {
        await openReady(page, '/menu/');
        const field = page
            .getByRole('main')
            .getByRole('searchbox', { name: 'Waar ben je naar op zoek?' });
        await field.pressSequentially('Burger');
        await expect
            .poll(() => services.detailsOf(BrowserEventName.Search))
            .toHaveLength(1);
        await field.fill('gast@example.test');
        await letTimePass(page, services);
        return [{ search_term: 'burger' }];
    },
    [BrowserEventName.SelectItem]: async ({ dish, page, services }) => {
        await openReady(page, searchPage(dish));
        await expect
            .poll(() => services.detailsOf(BrowserEventName.ViewItemList))
            .toContainEqual(
                listDetails(expect.arrayContaining([listedItem(dish)])),
            );
        await cardOf(page, dish)
            .getByRole('link', { exact: true, name: dish.name })
            .click();
        return [listDetails([listedItem(dish)])];
    },
    [BrowserEventName.SelectPickupSlot]: async ({ dish, page }) => {
        const main = await openCheckout(page, dish);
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
    [BrowserEventName.ViewCart]: async ({ dish, page }) => {
        await openCartWithDish(page, dish);
        return [shopDetails(dish)];
    },
    [BrowserEventName.ViewItem]: async ({ dish, page }) => {
        await page.goto(dishPage(dish));
        return [shopDetails(dish)];
    },
    [BrowserEventName.ViewItemList]: async ({ dish, page }) => {
        await page.goto(searchPage(dish));
        await cardOf(page, dish).scrollIntoViewIfNeeded();
        return expect.arrayContaining([
            listDetails(expect.arrayContaining([listedItem(dish)])),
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
        test(
            name,
            async ({
                context,
                menu,
                messages,
                ownerPage: owner,
                page,
                services,
            }) => {
                test.slow();
                const usesRealSpeed = name === BrowserEventName.WebVital;
                if (!usesRealSpeed) {
                    await page.clock.install();
                }
                await chooseBefore(context, EVERYTHING);
                const dish = await menu.dish();
                const expected = await MOMENTS[name]({
                    dish,
                    messages,
                    owner,
                    page,
                    services,
                });
                await expect
                    .poll(() => services.detailsOf(name), {
                        message: `no part of the site calls ${name}, or with other details`,
                    })
                    .toEqual(expected);
                await (usesRealSpeed
                    ? services.hearAll(page)
                    : letTimePass(page, services));
                expect(services.detailsOf(name), `${name} came again`).toEqual(
                    expected,
                );
            },
        );
    }
});

test('5.1 a dish is counted once per list', async ({
    context,
    menu,
    page,
    services,
}) => {
    await page.clock.install();
    await chooseBefore(context, EVERYTHING);
    const dish = await menu.dish();
    await page.goto(searchPage(dish));
    const card = cardOf(page, dish);
    const timesCounted = () =>
        JSON.stringify(services.detailsOf('view_item_list')).split(
            `"item_name":"${dish.name}"`,
        ).length - 1;
    await card.scrollIntoViewIfNeeded();
    await expect.poll(timesCounted).toBe(1);
    await page.evaluate(() => window.scrollTo({ behavior: 'instant', top: 0 }));
    await isObserved(card);
    await letTimePass(page, services);
    await card.scrollIntoViewIfNeeded();
    await isObserved(card);
    await letTimePass(page, services);
    expect(timesCounted()).toBe(1);
});

test('5.1 page speed has at most four decimals, and no FCP', async ({
    context,
    page,
    services,
}) => {
    await chooseBefore(context, EVERYTHING);
    await page.goto('/');
    await page.keyboard.press('Tab');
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
    menu,
    page,
    services,
}) => {
    const pack = await menu.package();
    const { name } = pack;
    await chooseBefore(context, EVERYTHING);
    await page.goto(packagePage(pack));
    const opener = page
        .getByRole('main')
        .getByRole('button', {
            name: /^(?:Stel samen|Hele pakket|In winkelmandje)/,
        })
        .first();
    const next = page
        .getByRole('group', { name: 'Aantal pakketten' })
        .locator('xpath=ancestor::form')
        .locator('button[type=submit]');
    await expect(opener.or(next).first()).toBeVisible();
    if (!(await next.isVisible())) {
        await opener.click();
    }
    const added = page
        .getByText(/toegevoegd aan winkelmandje/)
        .filter({ visible: true })
        .first();
    await expect(async () => {
        if (!(await added.isVisible()) && (await next.isVisible())) {
            await next.press('Enter');
        }
        await expect(added).toBeVisible({ timeout: ADDED_WITHIN_MS });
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
    await page.clock.install();
    await chooseBefore(context, EVERYTHING);
    await page.goto('/menu/');
    await expect.poll(views).toEqual(['/menu/']);
    await page
        .getByRole('group', { name: 'Toon alleen' })
        .getByRole('button', { name: 'Vegetarisch' })
        .press('Enter');
    await expect(page).toHaveURL(/\/menu\/\?/);
    await letTimePass(page, services);
    expect(views()).toEqual(['/menu/']);

    await page.evaluate(() => Reflect.set(window, 'isSameLoad', true));
    await page
        .getByRole('contentinfo')
        .getByRole('link', { exact: true, name: 'Over ons' })
        .first()
        .press('Enter');
    await expect(page).toHaveURL(/\/over-ons\/$/);
    expect(
        await page.evaluate(() => Reflect.get(window, 'isSameLoad') === true),
    ).toBe(true);
    await expect.poll(views).toEqual(['/menu/', '/over-ons/']);
    await page.goBack();
    await expect.poll(views).toEqual(['/menu/', '/over-ons/', '/menu/']);
    await letTimePass(page, services);
    expect(views()).toHaveLength(3);
});
