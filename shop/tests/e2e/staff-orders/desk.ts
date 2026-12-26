import { randomInt, randomUUID } from 'node:crypto';

import { addMinutes, dayOf, momentOf } from '@minomarkt/shared/dates';
import type { ClockTime, Day } from '@minomarkt/shared/shapes/basics';
import type { ChoiceAnswers } from '@minomarkt/shared/shapes/choices';
import {
    OrderForStaff,
    PlacedOrder,
} from '@minomarkt/shared/shapes/order';
import type { ChosenTime } from '@minomarkt/shared/shapes/pickup';
import { RefundPreview, RefundWhat } from '@minomarkt/shared/shapes/refund';
import { OrderState, WayToPay } from '@minomarkt/shared/values/order';
import type { Locator, Page } from '@playwright/test';
import { z } from 'zod';

import {
    PaymentChoice,
    type RefundAnswer,
} from '../../../infra/local/mollie/store.ts';
import { dashboard, inDatabase } from '../access/own-staff.ts';
import type { MolliePage } from '../fixtures/mollie.ts';
import { expect, test as base } from '../fixtures/shop.ts';
import { type CartWish, openStore, type Store } from '../fixtures/store.ts';
import { ONE_PROJECT } from '../menu/shop-data.ts';
import { type Customer, inventCustomer } from '../messages/ordering.ts';
import { forgetSharedLimits } from '../requests/requests.ts';

export const SALAD = 'salade-boomgaard';
export const CAKE = 'taart-honingraat';
export const LEMONADE = 'limonade-vlierwolk';
export const BAG = 'proef-linnen-tas';

const ORDERS = '/admin/shop/orders';
const MINUTES_PER_TIME = 15;
const TEST_TIME = 300_000;
const PAID_WITHIN_MS = 60_000;
const LAST_START: ClockTime = '19:45';

const Question = z.object({ values: z.object({ code: z.string() }) });

export interface DeskOrder extends PlacedOrder {
    readonly customer: Customer;
    readonly pickup: ChosenTime;
}

export interface OrderWish
    extends Pick<CartWish, 'chooseTime' | 'dishAddresses' | 'packageAddress'> {
    readonly hasEmail?: boolean;
    readonly way?: WayToPay;
}

export const plain = (text: string): string =>
    text.replaceAll(/\s+/g, ' ').trim();

export function euros(cents: number): RegExp {
    const [whole, part] = (cents / 100).toFixed(2).split('.');
    return new RegExp(`€\\s*${whole},${part}`);
}

export function quarterFromNow(minutes: number): Date {
    const moment = addMinutes(new Date(), minutes);
    moment.setMinutes(
        Math.floor(moment.getMinutes() / MINUTES_PER_TIME) * MINUTES_PER_TIME,
        0,
        0,
    );
    return moment;
}

export function question(page: Page): Locator {
    return page.getByRole('alertdialog');
}

export async function agree(page: Page, button: RegExp | string) {
    await question(page).getByRole('button', { name: button }).click();
}

export function section(page: Page, title: string): Locator {
    return page
        .getByRole('heading', { exact: true, level: 2, name: title })
        .locator('xpath=parent::div[contains(@class, "gap-y-4")]');
}

export function linkTo(page: Page, { number }: Pick<DeskOrder, 'number'>) {
    return page.getByRole('link', { name: `Bestelling #${number} openen` });
}

export function cardOf(
    page: Page,
    order: Pick<DeskOrder, 'number'>,
): Locator {
    return linkTo(page, order).locator('xpath=ancestor::div[4]');
}

export async function open(page: Page, path: string): Promise<void> {
    await forgetSharedLimits();
    await page.goto(dashboard(`/app${path}`));
}

export async function openOrder(
    page: Page,
    { orderId }: Pick<DeskOrder, 'orderId'>,
): Promise<Locator> {
    await open(page, `/orders/${orderId}`);
    const status = section(page, 'Status');
    await expect(status.getByText(/^Besteld op/)).toBeVisible();
    return status;
}

export async function chooseInMenu(
    page: Page,
    { number }: Pick<DeskOrder, 'number'>,
    action: string,
): Promise<void> {
    await page
        .getByRole('button', { name: `Meer acties voor bestelling #${number}` })
        .click();
    await page.getByRole('menuitem', { name: action }).click();
}

export async function tick(
    page: Page,
    orders: readonly Pick<DeskOrder, 'number'>[],
): Promise<void> {
    for (const { number } of orders) {
        await page
            .getByRole('checkbox', { name: `Kies bestelling #${number}` })
            .click();
    }
}

export class Desk {
    public constructor(
        public readonly store: Store,
        private readonly owner: Page,
    ) {}

    public async order({
        chooseTime = (times) => times[randomInt(times.length)],
        dishAddresses,
        hasEmail = false,
        packageAddress,
        way = WayToPay.Cash,
    }: OrderWish = {}): Promise<DeskOrder> {
        const customer = inventCustomer(hasEmail);
        const { email, phone } = customer;
        const cart = await this.store.fillCart(way, {
            chooseTime,
            details: { phone, ...(email !== null && { email }) },
            dishAddresses:
                dishAddresses ??
                (packageAddress === undefined ? [SALAD] : undefined),
            packageAddress,
        });
        const placed = await this.store.tryToPlace(cart);
        expect(placed.ok(), `place: ${placed.status()}`).toBe(true);
        return {
            ...PlacedOrder.parse(await placed.json()),
            customer,
            pickup: cart.pickup,
        };
    }

    public orders(count: number, wish: OrderWish = {}): Promise<DeskOrder[]> {
        return Promise.all(
            Array.from({ length: count }, () => this.order(wish)),
        );
    }

    public async paid(
        page: Page,
        mollie: MolliePage,
        wish: OrderWish = {},
        refundAnswer?: RefundAnswer,
    ): Promise<DeskOrder> {
        const order = await this.order({
            hasEmail: true,
            ...wish,
            way: WayToPay.Online,
        });
        if (order.payAddress === null) {
            throw new Error('The order has no payment page.');
        }
        await page.goto(order.payAddress);
        if (refundAnswer !== undefined) {
            await mollie.answerRefunds(refundAnswer);
        }
        await mollie.answer(PaymentChoice.Paid);
        await expect
            .poll(async () => (await this.read(order)).state, {
                timeout: PAID_WITHIN_MS,
            })
            .toBe(OrderState.Received);
        return order;
    }

    public async read({
        orderId,
    }: Pick<DeskOrder, 'orderId'>): Promise<OrderForStaff> {
        await forgetSharedLimits();
        const answer = await this.owner.request.get(`${ORDERS}/${orderId}`);
        expect(answer.ok(), `read: ${answer.status()}`).toBe(true);
        return OrderForStaff.parse(await answer.json());
    }

    public async step(
        order: Pick<DeskOrder, 'orderId'>,
        ...steps: readonly OrderState[]
    ): Promise<void> {
        for (const to of steps) {
            const { state } = await this.read(order);
            const answer = await this.owner.request.post(
                `${ORDERS}/${order.orderId}/step`,
                { data: { key: randomUUID(), seenState: state, to } },
            );
            expect(answer.ok(), `${to}: ${answer.status()}`).toBe(true);
        }
    }

    public ready(order: Pick<DeskOrder, 'orderId'>): Promise<void> {
        return this.step(order, OrderState.Preparing, OrderState.Ready);
    }

    public async confirmed(
        path: string,
        data: object,
        timeout?: number,
    ): Promise<unknown> {
        await forgetSharedLimits();
        const address = `${ORDERS}${path}`;
        const asked = await this.owner.request.post(address, { data });
        expect(asked.status(), `${path} asks first`).toBe(409);
        const { code } = Question.parse(await asked.json()).values;
        const answer = await this.owner.request.post(address, {
            data: { confirmation: code },
            timeout,
        });
        expect(answer.ok(), `${path}: ${answer.status()}`).toBe(true);
        return answer.json();
    }

    public async previewRefund(
        { orderId }: Pick<DeskOrder, 'orderId'>,
        amountCents: number,
    ) {
        const target = { amountCents, what: RefundWhat.Amount };
        const answer = await this.owner.request.post(
            `${ORDERS}/${orderId}/refund/preview`,
            { data: { target } },
        );
        const { key } = RefundPreview.parse(await answer.json());
        return { previewKey: key, target };
    }

    public async cancel(
        order: Pick<DeskOrder, 'orderId'>,
    ): Promise<void> {
        const { state } = await this.read(order);
        await this.confirmed(`/${order.orderId}/cancel`, { seenState: state });
    }

    public async enter(content: object): Promise<string> {
        await forgetSharedLimits();
        const preview = await this.owner.request.post(ORDERS, {
            data: { ...content, work: 'preview' },
        });
        expect(preview.ok(), `preview: ${preview.status()}`).toBe(true);
        const { amounts } = z
            .object({
                amounts: z.object({ total: z.object({ netCents: z.int() }) }),
            })
            .parse(await preview.json());
        const placed = await this.confirmed('', {
            ...content,
            expectedTotalCents: amounts.total.netCents,
            work: 'place',
        });
        return PlacedOrder.parse(placed).orderId;
    }

    public async dishId(address: string): Promise<string> {
        const { dishes } = await this.store.menu();
        const dish = dishes.find((one) => one.address === address);
        if (dish === undefined) {
            throw new Error(`The invented menu has no ${address}.`);
        }
        return dish.id;
    }

    public async choices(
        address: string,
        labels: readonly string[],
    ): Promise<ChoiceAnswers> {
        const { dishes } = await this.store.menu();
        const groups =
            dishes.find((one) => one.address === address)?.choiceGroups ?? [];
        return groups.flatMap(({ choices, id: groupId }) => {
            const choiceIds = choices
                .filter(({ label }) => labels.includes(label))
                .map(({ id }) => id);
            return choiceIds.length === 0 ? [] : [{ choiceIds, groupId }];
        });
    }

    public async stockOf(address: string): Promise<number | null> {
        const { dishes } = await this.store.menu();
        return dishes.find((one) => one.address === address)?.stock ?? null;
    }

    public async pickUpAt(
        { orderId }: Pick<DeskOrder, 'orderId'>,
        startsAt: Date,
    ): Promise<void> {
        const endsAt = addMinutes(startsAt, MINUTES_PER_TIME);
        await inDatabase(
            (sql) => sql`
                update "pickup_booking"
                set "day" = ${dayOf(startsAt)}, "starts_at" = ${startsAt},
                    "ends_at" = ${endsAt}
                where "order_id" = ${orderId} and "state" = 'active'
            `,
        );
    }

    public async fillTime(
        day: Day,
        start: ClockTime,
        places: number,
    ): Promise<void> {
        const startsAt = momentOf(day, start);
        const endsAt = addMinutes(startsAt, MINUTES_PER_TIME);
        await inDatabase(async (sql) => {
            for (let place = 0; place < places; place += 1) {
                const id = randomUUID();
                await sql`
                    insert into "pickup_booking"
                        ("id", "day", "starts_at", "ends_at", "order_id", "state")
                    values (${`pickbook_${id}`}, ${day}, ${startsAt}, ${endsAt},
                        ${`order_${id}`}, 'active')
                `;
            }
        });
    }
}

export function withTimeAfter(
    times: readonly ChosenTime[],
): ChosenTime | undefined {
    const possible = times.filter(({ start }) => start < LAST_START);
    return possible[randomInt(possible.length)];
}

interface DeskFixtures {
    readonly desk: Desk;
}

export const test = base.extend<DeskFixtures>({
    desk: async ({ ownerPage, playwright }, use, testInfo) => {
        testInfo.skip(
            testInfo.project.name !== ONE_PROJECT,
            'The dashboard is the same in every browser, and orders fill the times',
        );
        testInfo.setTimeout(TEST_TIME);
        const store = await openStore(playwright);
        await use(new Desk(store, ownerPage));
        await store.close();
    },
});

export function skipAroundMidnight(): void {
    const hour = new Date().getHours();
    test.skip(
        hour < 1 || hour >= 22,
        'An order of today needs an hour before and after now',
    );
}

export { expect };
