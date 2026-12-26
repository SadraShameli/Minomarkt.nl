import { randomInt, randomUUID } from 'node:crypto';

import { addDays, dayOf, momentOf } from '@minomarkt/shared/dates';
import type { ClockTime, Day } from '@minomarkt/shared/shapes/basics';
import { PlacedOrder } from '@minomarkt/shared/shapes/order';
import type { ChosenTime } from '@minomarkt/shared/shapes/pickup';
import { OrderState, WayToPay } from '@minomarkt/shared/values/order';
import type { Locator, Page } from '@playwright/test';

import { expect, test as base } from '../fixtures/shop.ts';
import { type CartWish, openStore, type Store } from '../fixtures/store.ts';
import { dishOf } from '../menu/shop-data.ts';
import { forgetSharedLimits } from '../requests/requests.ts';
import { AccountPage } from './account-page.ts';

const STEPS = [
    OrderState.Received,
    OrderState.Preparing,
    OrderState.Ready,
    OrderState.PickedUp,
] as const;

const ORDERS_IN_LIST = '/account/bestellingen/';

export const CALZONE = dishOf('calzone-vuurtoren');
export const BURGER = dishOf('burger-moestuin');
export const FLATBREAD = dishOf('plaatbrood-molenwiek');

export interface OwnOrder extends PlacedOrder {
    readonly pickup: ChosenTime;
}

export interface OrderWish
    extends Pick<CartWish, 'chooseTime' | 'dishAddresses' | 'packageAddress'> {
    readonly phone?: string;
    readonly way?: WayToPay;
}

export function dayInWords(day: Day): string {
    return new Intl.DateTimeFormat('nl-NL', {
        day: 'numeric',
        month: 'long',
        timeZone: 'Europe/Amsterdam',
        weekday: 'long',
    }).format(momentOf(day, '12:00'));
}

export function pickupDayInWords(day: Day): string {
    const words = dayInWords(day);
    return day === dayOf(new Date())
        ? 'Vandaag'
        : `${words.charAt(0).toUpperCase()}${words.slice(1)}`;
}

export function inDays(days: number): Day {
    return addDays(dayOf(new Date()), days);
}

export function inMain(page: Page, name: RegExp | string): Locator {
    const main = page.getByRole('main');
    return main
        .getByRole('link', { name })
        .or(main.getByRole('button', { name }))
        .filter({ visible: true })
        .first();
}

export function orderPage({ number }: Pick<OwnOrder, 'number'>): string {
    return `/account/bestelgegevens/${number}/`;
}

export class CustomerOrders {
    public constructor(
        public readonly store: Store,
        private readonly staff: Page,
    ) {}

    public async place(
        email: string,
        {
            chooseTime = (times) => times[randomInt(times.length)],
            dishAddresses,
            packageAddress,
            phone,
            way = WayToPay.Cash,
        }: OrderWish = {},
    ): Promise<OwnOrder> {
        const cart = await this.store.fillCart(way, {
            chooseTime,
            details: { email, ...(phone !== undefined && { phone }) },
            dishAddresses:
                dishAddresses ??
                (packageAddress === undefined ? [CALZONE.address] : []),
            packageAddress,
        });
        const placed = await this.store.tryToPlace(cart);
        expect(placed.ok(), `place: ${placed.status()}`).toBe(true);
        return {
            ...PlacedOrder.parse(await placed.json()),
            pickup: cart.pickup,
        };
    }

    public async pickUp({
        orderId,
    }: Pick<OwnOrder, 'orderId'>): Promise<void> {
        for (const [place, to] of STEPS.slice(1).entries()) {
            await forgetSharedLimits();
            const step = await this.staff.request.post(
                `/admin/shop/orders/${orderId}/step`,
                {
                    data: {
                        key: randomUUID(),
                        seenState: STEPS[place],
                        to,
                    },
                },
            );
            expect(step.ok(), `${to}: ${step.status()}`).toBe(true);
        }
    }

    public async firstFreeDay(start: ClockTime): Promise<Day> {
        const { cartId } = await this.store.fillCart();
        const found = (await this.store.freeTimes(cartId)).find(
            (time) => time.start === start,
        );
        if (found === undefined) {
            throw new Error(`No day has ${start} free.`);
        }
        return found.day;
    }

    public async allergenIds(
        names: readonly string[],
    ): Promise<readonly string[]> {
        const { terms } = await this.store.menu();
        return names.map((name) => {
            const term = terms.find((one) => one.name === name);
            if (term === undefined) {
                throw new Error(`The invented menu has no ${name}.`);
            }
            return term.id;
        });
    }
}

export async function addEarlierOrders(
    page: Page,
    expectedOrders = 1,
): Promise<string> {
    await page.goto('/account/');
    await inMain(page, 'Voeg toe aan mijn account').click();
    const message = page
        .getByText(
            expectedOrders === 1
                ? /^1\s+eerdere\s+bestelling\s+is\s+aan\s+je\s+account\s+toegevoegd\./
                : new RegExp(
                      `^${expectedOrders}\\s+eerdere\\s+bestellingen\\s+zijn\\s+aan\\s+je\\s+account\\s+toegevoegd\\.`,
                  ),
        )
        .first();
    await expect(message).toBeVisible();
    const text = (await message.textContent()) ?? '';
    return text.replaceAll(/\s+/g, ' ');
}

export async function countOrders(page: Page): Promise<number> {
    await page.goto(ORDERS_IN_LIST);
    const status = page.getByRole('main').getByText(/^\d+\s+bestelling(?:en)?$/);
    await expect(status.first()).toBeVisible();
    return Number.parseInt((await status.first().textContent()) ?? '', 10);
}

interface AccountFixtures {
    readonly account: AccountPage;
    readonly orders: CustomerOrders;
}

export const test = base.extend<AccountFixtures>({
    account: async ({ messages, page }, use) => {
        await use(new AccountPage(page, messages));
    },
    orders: async ({ playwright, staffPage }, use) => {
        const store = await openStore(playwright);
        await use(new CustomerOrders(store, staffPage));
        await store.close();
    },
});

export { expect };
