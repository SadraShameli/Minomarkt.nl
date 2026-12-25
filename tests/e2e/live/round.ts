import { expect, type Page } from '@playwright/test';

import type { CheckoutPage } from '../pages/checkout-page.ts';
import type { OrderWindow } from '../pages/order-window.ts';
import type { Storefront } from '../pages/storefront.ts';
import type { Lock } from './lock.ts';

import { Payment } from '../pages/checkout-page.ts';

export const MAIN_PAGES = [
    '/',
    '/producten/',
    '/pakketten/',
    '/menu/',
    '/catering/',
    '/contact/',
    '/over-ons/',
    '/winkel/',
    '/kennisbank/',
    '/cart/',
] as const;

interface Shop {
    checkout: CheckoutPage;
    orderWindow: OrderWindow;
    storefront: Storefront;
}

const OK = 200;
const DISHES = '/producten/';
const DISH_BUTTON = 'button[data-mino-quick-view]';

export async function opensCleanly(
    page: Page,
    lock: Lock,
    path: string,
): Promise<void> {
    const faults: string[] = [];
    page.on('pageerror', ({ message }) => faults.push(message));
    page.on('console', (message) => {
        if (message.type() === 'error') {
            const { url } = message.location();
            faults.push(`${message.text()} ${url}`.trim());
        }
    });
    const answer = await page.goto(path);
    expect(answer?.status(), `${path} answers`).toBe(OK);
    await expect(page.locator('h1').first()).toBeAttached();
    expect(
        faults.filter((fault) => !lock.explains(fault)),
        `${path} has no errors`,
    ).toEqual([]);
}

export async function reachesTheCheckout(
    page: Page,
    { checkout, orderWindow, storefront }: Shop,
): Promise<void> {
    await storefront.open(DISHES);
    const dish = page.locator(DISH_BUTTON).filter({ visible: true }).first();
    await storefront.order(
        Number(await dish.getAttribute('data-mino-quick-view')),
    );
    await orderWindow.isReady();
    await orderWindow.order();
    await storefront.cartHolds(1);

    await checkout.open();
    for (const payment of Object.values(Payment)) {
        await expect(
            checkout.payment(payment),
            `${payment} is offered`,
        ).toBeAttached();
    }
}
