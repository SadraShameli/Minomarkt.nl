import { expect, type Locator, type Page } from '@playwright/test';

import type { Hand } from './hand.ts';

import { centsIn } from '../shop/money.ts';

export const Payment = {
    Card: 'mollie_wc_gateway_creditcard',
    Cash: 'cod',
    Ideal: 'mollie_wc_gateway_ideal',
} as const;

type PaymentName = (typeof Payment)[keyof typeof Payment];

const CUSTOMER = { name: 'E2e Proef', phone: '0612345678' } as const;
const PAST_MOMENT = '2020-01-01 12:00:00|2020-01-01 12:15:00';
const RECEIVED = /\/order-received\/(\d+)|\/bestelling-ontvangen\/(\d+)/;
const UNPAID = /\/order-pay\/(\d+)/;
const REFRESHED = /wc-ajax=update_order_review/;
const ORDER_TIME = 25_000;

export class CheckoutPage {
    public readonly paymentProblem: Locator;

    public readonly placeOrder: Locator;

    private readonly moment: Locator;

    public constructor(
        private readonly page: Page,
        private readonly hand: Hand,
        private readonly url: string,
        private readonly visitor = 0,
    ) {
        this.paymentProblem = page
            .locator('[data-mino-toasts-stack] [data-mino-toast="error"]')
            .or(page.locator('main [role="alert"]:visible'))
            .first();
        this.moment = page.locator(
            '[data-mino-slot-day]:not([hidden]) [data-mino-slot-time]',
        );
        this.placeOrder = page.locator('#place_order');
    }

    public async open(): Promise<void> {
        const refreshed = this.page.waitForResponse(REFRESHED);
        await this.page.goto(this.url);
        await refreshed;
        await this.isSettled();
    }

    public payment(name: PaymentName): Locator {
        return this.page.locator(`#payment_method_${name}`);
    }

    public async fill(payment: PaymentName): Promise<void> {
        await this.page.locator('#billing_first_name').fill(CUSTOMER.name);
        await this.page.locator('#billing_phone').fill(CUSTOMER.phone);
        await this.chooseMoment();
        await this.isSettled();
        await this.choosePayment(payment);
        const agreed = this.page.locator('#mino_pickup_ack');
        if (!(await agreed.isChecked())) {
            await this.hand.press(
                this.page.locator('#mino_pickup_ack_field .mino-checkbox__box'),
            );
        }
        await expect(agreed).toBeChecked();
    }

    public async addsUpTo(cents: number): Promise<void> {
        const totals = this.page.locator('[data-mino-cart-total]:visible');
        await expect
            .poll(
                async () => [
                    ...new Set((await totals.allInnerTexts()).map(centsIn)),
                ],
                { message: 'every total of the checkout is right' },
            )
            .toEqual([cents]);
    }

    public async place(): Promise<number> {
        await this.hand.press(this.placeOrder);

        return this.received();
    }

    public async received(): Promise<number> {
        await this.page.waitForURL(RECEIVED, {
            timeout: ORDER_TIME,
            waitUntil: 'domcontentloaded',
        });
        const found = RECEIVED.exec(this.page.url());

        return Number(found?.[1] ?? found?.[2]);
    }

    public async loseMoment(): Promise<void> {
        await this.moment.evaluate((select, past) => {
            const [chosen] = (select as HTMLSelectElement).selectedOptions;
            if (chosen) {
                chosen.value = past;
            }
        }, PAST_MOMENT);
        const isBack = this.page.waitForEvent('load');
        await this.hand.press(this.placeOrder);
        await isBack;
        await this.isSettled();
    }

    public async unpaid(): Promise<number> {
        await this.page.waitForURL(UNPAID, { waitUntil: 'domcontentloaded' });

        return Number(UNPAID.exec(this.page.url())?.[1]);
    }

    public async payAgain(payment: PaymentName): Promise<void> {
        await this.choosePayment(payment);
        await this.hand.press(this.placeOrder);
    }

    private async choosePayment(payment: PaymentName): Promise<void> {
        await this.hand.press(
            this.page.locator(`label[for="payment_method_${payment}"]`),
        );
        await expect(this.payment(payment)).toBeChecked();
    }

    private async chooseMoment(): Promise<void> {
        const days = await this.page
            .locator('[data-mino-slot-day]')
            .evaluateAll((all) =>
                all.map((day) => ({
                    date: day.getAttribute('data-mino-slot-day') ?? '',
                    moments: [
                        ...day.querySelectorAll<HTMLOptionElement>(
                            'option:not([disabled])',
                        ),
                    ].map(({ value }) => value),
                })),
            );
        const free = (days.length > 1 ? days.slice(1) : days).flatMap(
            ({ date, moments }) => moments.map((moment) => ({ date, moment })),
        );
        const chosen = free[this.visitor % free.length];
        if (!chosen) {
            throw new Error('The shop offers no pickup moment.');
        }
        const day = this.page.locator(
            `input[name="mino_pickup_day"][value="${chosen.date}"]`,
        );
        if (!(await day.isChecked())) {
            await this.hand.press(
                this.page.locator('.mino-slot-picker__day', {
                    has: this.page.locator(`[value="${chosen.date}"]`),
                }),
            );
        }
        await expect(day).toBeChecked();
        await this.moment.selectOption(chosen.moment);
    }

    private async isSettled(): Promise<void> {
        await expect(
            this.page.locator('.blockUI, form.checkout.processing'),
        ).toHaveCount(0);
        await expect(this.placeOrder).toBeEnabled();
    }
}
