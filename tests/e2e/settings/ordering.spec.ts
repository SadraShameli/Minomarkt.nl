import { ProblemCode } from '@minomarkt/shared/problems';
import { PayState, WayToPay } from '@minomarkt/shared/values/order';
import { Role } from '@minomarkt/shared/values/people';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';
import { PaymentChoice } from '@minomarkt/tests/fakes/mollie/store';
import type { Locator, Page } from '@playwright/test';
import { z } from 'zod';

import { dashboard, readLog } from '../access/own-staff.ts';
import { secureSite } from '../fixtures/settings.ts';
import { expect, test } from '../fixtures/shop.ts';
import { openStore, type ReadyCart, type Store } from '../fixtures/store.ts';
import {
    confirmIn,
    ON_SITE_WITHIN_MS,
    openGroup,
    sendConfirmed,
    type SignedIn,
    signInAs,
} from './settings-page.ts';

const Paying = z.object({ payState: z.enum(PayState).optional() });

const MENU = '/producten/';
const CHECKOUT = '/afrekenen/';
const OFF = 'Online bestellen staat op dit moment uit.';
const ORDER_BUTTON = /^Bestel(?:len)?\s/;
const REOPENS_AT = '2035-01-09T12:00';
const REOPENS = 'Je kunt weer bestellen vanaf dinsdag 9 januari om 12:00.';
const CART_WORKS_MS = 7 * 24 * 60 * 60 * 1000;
const ALLOW = 'Eén testbestelling toestaan';

async function giveCart(site: Page, { cartId }: ReadyCart): Promise<void> {
    const keptUntil = Math.floor((Date.now() + CART_WORKS_MS) / 1000);
    await site.context().addCookies([
        {
            httpOnly: true,
            name: '__Host-mino_cart',
            sameSite: 'Lax',
            secure: true,
            url: secureSite(),
            value: `${cartId}.${keptUntil}`,
        },
    ]);
}

function switchBlock(page: Page): Locator {
    return page
        .getByRole('heading', { exact: true, name: 'Online bestellen' })
        .locator('..');
}

async function openOrdering(page: Page): Promise<void> {
    await openGroup(page, SettingGroup.Ordering);
    await expect(switchBlock(page)).toBeVisible();
}

async function stopOrdering(page: Page, reopensAt = ''): Promise<void> {
    await openOrdering(page);
    await switchBlock(page).getByLabel('Weer open op').fill(reopensAt);
    await page.getByRole('button', { name: 'Bestellen stoppen' }).click();
    await expect(page.getByRole('alertdialog')).toContainText(
        'ook niet wie al aan het afrekenen is',
    );
    await confirmIn(page);
    await expect(
        page.getByText('Online bestellen staat uit').first(),
    ).toBeVisible();
}

async function expectOnMenu(site: Page, texts: readonly string[]) {
    await expect(async () => {
        await site.goto(MENU);
        for (const text of texts) {
            await expect(site.getByRole('main')).toContainText(text, {
                timeout: 1000,
            });
        }
    }).toPass({ timeout: ON_SITE_WITHIN_MS });
}

test.describe('stopping and starting ordering', () => {
    let owner: SignedIn;
    let store: Store;

    test.beforeEach(async ({ newVisitor, playwright, request }) => {
        owner = await signInAs(Role.Owner, { newVisitor, request });
        store = await openStore(playwright);
    });

    test.afterEach(async () => {
        if (!(await store.status()).orderingOn) {
            await sendConfirmed(owner.page, '/admin/shop/ordering', {
                on: true,
            });
        }
        await store.close();
    });

    test('does nothing without a yes', async () => {
        const { page } = owner;
        await openOrdering(page);
        await page.getByRole('button', { name: 'Bestellen stoppen' }).click();
        await page
            .getByRole('alertdialog')
            .getByRole('button', { name: 'Annuleren' })
            .click();
        await expect(page.getByRole('alertdialog')).toBeHidden();
        expect((await store.status()).orderingOn).toBe(true);
        await expect
            .poll(() => readLog(owner.person))
            .toContainEqual({
                action: 'ordering.switch',
                result: 'cancelled',
            });
    });

    test('refuses who is at the checkout and keeps the cart', async ({
        page: site,
    }) => {
        const cart = await store.fillCart();
        await giveCart(site, cart);
        await site.goto(CHECKOUT);
        const main = site.getByRole('main');
        await expect(main.getByLabel('Voornaam').first()).toBeVisible();
        await stopOrdering(owner.page, REOPENS_AT);
        await site.reload();
        await expect(main).toContainText(OFF);
        await expect(main).toContainText(REOPENS);
        const refused = await store.tryToPlace(cart);
        expect(refused.ok()).toBe(false);
        expect(await refused.json()).toMatchObject({
            cart: { count: 1 },
            code: ProblemCode.OrderingOff,
        });
        expect((await store.cart(cart.cartId)).count).toBe(1);

        await owner.page
            .getByRole('button', { name: 'Bestellen weer aanzetten' })
            .click();
        await confirmIn(owner.page);
        await expect(
            owner.page.getByText('Online bestellen staat aan').first(),
        ).toBeVisible();
        expect((await store.tryToPlace(cart)).ok()).toBe(true);
    });

    test('leaves the whole menu, without a button that does nothing', async ({
        page: site,
    }) => {
        const main = site.getByRole('main');
        const dishes = main.locator('a[href^="/gerecht/"]');
        const buttons = main.getByRole('button', { name: ORDER_BUTTON });
        const mayBeOrdered = () =>
            expect(async () => {
                await site.goto(MENU);
                await expect(buttons.first()).toBeVisible({ timeout: 1000 });
            }).toPass({ timeout: ON_SITE_WITHIN_MS });
        await mayBeOrdered();
        const dishesBefore = await dishes.count();

        await stopOrdering(owner.page, REOPENS_AT);
        await expectOnMenu(site, [OFF, REOPENS]);
        await expect(buttons).toHaveCount(0);
        await expect(dishes).toHaveCount(dishesBefore);

        await sendConfirmed(owner.page, '/admin/shop/ordering', { on: true });
        await mayBeOrdered();
        await expect(main).not.toContainText(OFF);
    });

    test('lets a customer pay an order that is still open', async ({
        mollie,
        page: site,
    }) => {
        const { address, orderId } = await store.order(WayToPay.Online);
        await stopOrdering(owner.page);
        await site.goto(address);
        await site
            .getByRole('main')
            .getByRole('link', { name: 'Verder met betalen' })
            .first()
            .click();
        await mollie.answer(PaymentChoice.Paid);
        await expect
            .poll(
                async () => {
                    const order = await owner.page.request.get(
                        dashboard(`/admin/shop/orders/${orderId}`),
                    );
                    return Paying.parse(await order.json()).payState;
                },
                { timeout: ON_SITE_WITHIN_MS },
            )
            .toBe(PayState.Paid);
    });

    test('gives the owner one test order, and nobody else', async ({
        page: site,
    }) => {
        const { page } = owner;
        const [first, second, visitor] = [
            await store.fillCart(),
            await store.fillCart(),
            await store.fillCart(),
        ];
        await openOrdering(page);
        await expect(page.getByRole('button', { name: ALLOW })).toHaveCount(0);
        await stopOrdering(page);
        await page.getByRole('button', { name: ALLOW }).click();
        await confirmIn(page);
        const link = page.getByRole('link', { name: 'Link openen' });
        const address = new URL((await link.getAttribute('href')) ?? '');
        expect(address.pathname).toBe('/afrekenen/testbestelling/');
        const code = address.searchParams.get('code');

        await expectOnMenu(site, [OFF]);
        expect((await store.status()).orderingOn).toBe(false);
        expect((await store.tryToPlace(visitor)).ok()).toBe(false);

        expect((await store.tryToPlace(first, code)).ok()).toBe(true);
        const again = await store.tryToPlace(second, code);
        expect(again.ok()).toBe(false);
        expect(await again.json()).toMatchObject({
            code: ProblemCode.OrderingOff,
        });
    });
});
