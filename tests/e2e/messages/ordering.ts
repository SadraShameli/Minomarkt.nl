import { randomInt } from 'node:crypto';

import { momentOf } from '@minomarkt/shared/dates';
import { DELAY_MINUTES, minutesOf } from '@minomarkt/shared/pickup-steps';
import { ClockTime } from '@minomarkt/shared/shapes/basics';
import { ChosenTime } from '@minomarkt/shared/shapes/cart-details';
import type { Dish } from '@minomarkt/shared/shapes/catalogue';
import { RefundPreview, RefundWhat } from '@minomarkt/shared/shapes/refund';
import {
    MessageChannel,
    type MessageKind,
} from '@minomarkt/shared/values/message-kinds';
import { OrderState } from '@minomarkt/shared/values/order';
import type { PaymentChoice } from '@minomarkt/tests/fakes/mollie/store';
import type { Page } from '@playwright/test';
import { z } from 'zod';

import { dashboard } from '../access/own-staff.ts';
import { forgetSharedLimits } from '../fixtures/limits.ts';
import type { KeptMessage, KeptMessages } from '../fixtures/messages.ts';
import type { MolliePage } from '../fixtures/mollie.ts';
import { isAlive } from '../fixtures/ready.ts';
import { expect } from '../fixtures/shop.ts';
import { dishPage, LONGEST_CACHE_MS } from '../menu/shop-data.ts';
import { sendConfirmed } from '../settings/settings-page.ts';

const ORDER_PAGE = /\/afrekenen\/bestelling-ontvangen\/(\d+)\//;
const LOOK_MS = 2000;
const PLACE_TIME = 30_000;
const MESSAGE_TIME = 90_000;
const DELAYS = 2;

const Order = z.object({
    id: z.string(),
    pickup: ChosenTime,
    state: z.enum(OrderState),
});

type Order = z.infer<typeof Order>;

export interface Customer {
    readonly email: string | null;
    readonly firstName: string;
    readonly phone: string;
}

export function inventCustomer(hasEmail: boolean): Customer {
    const id = crypto.randomUUID().slice(0, 8);
    return {
        email: hasEmail ? `bestelling-${id}@example.test` : null,
        firstName: 'Femke',
        phone: `+3120000${randomInt(1000, 10_000)}`,
    };
}

async function chooseTime(page: Page): Promise<void> {
    const days = page.getByRole('radiogroup', { name: /Datum/ });
    const dates = days.getByRole('radio', { disabled: false });
    const times = page.getByRole('combobox', { name: /Tijdstip/ });
    const free = times.locator('option:enabled:not([value=""])');
    const count = await dates.count();
    for (let index = count - 1; index >= 0; index -= 1) {
        const date = dates.nth(index);
        await isAlive(date);
        await date.check({ force: true });
        await expect(date).toBeChecked();
        await expect(free).not.toHaveCount(0);
        const starts = ClockTime.array().parse(
            await free.evaluateAll((options) =>
                options.map((option) => option.getAttribute('value')),
            ),
        );
        const minutes = new Set(starts.map(minutesOf));
        const start = starts.find((time) =>
            Array.from(
                { length: DELAYS },
                (_, step) => minutesOf(time) + (step + 1) * DELAY_MINUTES,
            ).every((later) => minutes.has(later)),
        );
        if (start !== undefined) {
            await times.selectOption(start);
            await expect(times).toHaveValue(start);
            return;
        }
    }
    throw new Error('No pickup time with room for both delays.');
}

async function placeOrder(
    page: Page,
    { email, firstName, phone }: Customer,
    way: RegExp,
    dish: Dish,
): Promise<void> {
    const order = page
        .getByRole('main')
        .getByRole('button', { name: /^Bestellen/ })
        .first();
    await expect(async () => {
        await page.goto(dishPage(dish));
        await expect(order).toBeVisible({ timeout: LOOK_MS });
    }).toPass({ timeout: LONGEST_CACHE_MS });
    await order.click();
    await expect(
        page
            .getByText(`${dish.name} toegevoegd aan winkelmandje`)
            .filter({ visible: true })
            .first(),
    ).toBeVisible();
    await page.goto('/afrekenen/');
    await page.getByLabel('Voornaam').fill(firstName);
    await page.getByLabel('Telefoon').fill(phone);
    if (email !== null) {
        await page
            .getByRole('main')
            .getByLabel('E-mailadres')
            .first()
            .fill(email);
    }
    await chooseTime(page);
    await page
        .getByRole('radiogroup', { name: 'Betaalmethode' })
        .getByRole('radio', { name: way })
        .check({ force: true });
    const box = page.getByRole('checkbox', { name: /zelf moet ophalen/ });
    await box.press('Space');
    await expect(box).toBeChecked();
    await page.getByRole('button', { name: /^Bestellen en betalen/ }).click();
}

async function numberOnPage(page: Page): Promise<string> {
    await page.waitForURL(ORDER_PAGE, { timeout: PLACE_TIME });
    const number = ORDER_PAGE.exec(page.url())?.[1];
    if (number === undefined) {
        throw new Error('The order page has no number.');
    }
    return number;
}

export async function orderInCash(
    page: Page,
    customer: Customer,
    dish: Dish,
): Promise<string> {
    await placeOrder(page, customer, /Contant/, dish);
    return numberOnPage(page);
}

export async function orderOnline(
    page: Page,
    mollie: MolliePage,
    customer: Customer,
    choice: PaymentChoice,
    dish: Dish,
): Promise<void> {
    await placeOrder(page, customer, /iDEAL/, dish);
    await mollie.answer(choice);
}

export class StaffOrder {
    private readonly address: string;

    public constructor(
        private readonly page: Page,
        number: string,
    ) {
        this.address = `/admin/shop/orders/${number}`;
    }

    public async read(): Promise<Order> {
        const answer = await this.page.request.get(dashboard(this.address));
        return Order.parse(await answer.json());
    }

    public async step(to: OrderState): Promise<void> {
        const { state } = await this.read();
        await this.post('step', {
            key: crypto.randomUUID(),
            seenState: state,
            to,
        });
    }

    public async delay(): Promise<string> {
        const { pickup, state } = await this.read();
        await this.post('delay', {
            key: crypto.randomUUID(),
            seenStart: momentOf(pickup.day, pickup.start).toISOString(),
            seenState: state,
        });
        return (await this.read()).pickup.start;
    }

    public async cancel(): Promise<void> {
        const { state } = await this.read();
        await this.post('cancel', { seenState: state });
    }

    public async refundAmount(amountCents: number): Promise<void> {
        const target = { amountCents, what: RefundWhat.Amount };
        const { id } = await this.read();
        const answer = await this.page.request.post(
            dashboard(`/admin/shop/orders/${id}/refund/preview`),
            { data: { target } },
        );
        const { key } = RefundPreview.parse(await answer.json());
        await this.post('refund', {
            previewKey: key,
            reason: 'Verzonnen reden',
            stock: [],
            target,
            work: 'refund',
        });
    }

    private async post(work: string, data: object): Promise<void> {
        const { id } = await this.read();
        await forgetSharedLimits();
        await sendConfirmed(
            this.page,
            `/admin/shop/orders/${id}/${work}`,
            data,
        );
    }
}

export class Inbox {
    public constructor(
        private readonly messages: KeptMessages,
        private readonly customer: Customer,
    ) {}

    public mails(kind: MessageKind): Promise<readonly KeptMessage[]> {
        return this.customer.email === null
            ? Promise.resolve([])
            : this.messages.find({
                  channel: MessageChannel.Email,
                  kind,
                  receiver: this.customer.email,
              });
    }

    public sms(kind: MessageKind): Promise<readonly KeptMessage[]> {
        return this.messages.find({
            channel: MessageChannel.Sms,
            kind,
            receiver: this.customer.phone,
        });
    }

    public async oneMail(kind: MessageKind): Promise<KeptMessage> {
        return this.one(kind, () => this.mails(kind));
    }

    public async oneSms(kind: MessageKind): Promise<KeptMessage> {
        return this.one(kind, () => this.sms(kind));
    }

    private async one(
        kind: MessageKind,
        read: () => Promise<readonly KeptMessage[]>,
    ): Promise<KeptMessage> {
        await expect
            .poll(async () => (await read()).length, {
                message: kind,
                timeout: MESSAGE_TIME,
            })
            .toBe(1);
        const [message] = await read();
        if (message === undefined) {
            throw new Error(`${kind} was removed again.`);
        }
        return message;
    }
}
