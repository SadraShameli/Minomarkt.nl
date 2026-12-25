import { expect, type Locator, type Page } from '@playwright/test';

import type { Hand } from './hand.ts';

import { centsIn } from '../shop/money.ts';

export const Payment = {
    Card: 'mollie_wc_gateway_creditcard',
    Cash: 'cod',
    Ideal: 'mollie_wc_gateway_ideal',
} as const;

type PaymentName = (typeof Payment)[keyof typeof Payment];

interface Choices {
    isAgreed: boolean;
    moment: string;
    name: string;
    note: string;
    payment: string;
    phone: string;
}

interface FoldFrame {
    height: number;
    top: number;
}

declare global {
    interface Window {
        e2eFoldFrames?: FoldFrame[];
    }
}

const CUSTOMER = { name: 'E2e Proef', phone: '0612345678' } as const;
const PAST_MOMENT = '2020-01-01 12:00:00|2020-01-01 12:15:00';
const RECEIVED = /\/order-received\/(\d+)|\/bestelling-ontvangen\/(\d+)/;
const UNPAID = /\/order-pay\/(\d+)/;
const REFRESHED = /wc-ajax=update_order_review/;
const ORDER_TIME = 25_000;
const LEAST_CARD_FIELDS = 200;
const STILL = 2;

export class CheckoutPage {
    public readonly paymentProblem: Locator;

    public readonly placeOrder: Locator;

    private readonly cardFields: Locator;

    private readonly moment: Locator;

    private readonly note: Locator;

    private readonly steps: Locator;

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
        this.cardFields = page.locator(
            `.payment_box.payment_method_${Payment.Card}`,
        );
        this.note = page.locator('#pickup_notes');
        this.moment = page.locator(
            '[data-mino-slot-day]:not([hidden]) [data-mino-slot-time]',
        );
        this.placeOrder = page.locator('#place_order');
        this.steps = page.locator('[data-mino-checkout-step]');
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

    public async tapFirstStep(): Promise<void> {
        await this.hand.press(this.steps.first());
        await expect
            .poll(() => this.page.evaluate(() => window.scrollY), {
                message: 'the page goes to the tapped step',
            })
            .toBeGreaterThan(0);
        await this.marksStep(this.steps.first());
    }

    public async dragToEnd(): Promise<void> {
        await this.page.evaluate(() => {
            window.scrollTo({
                behavior: 'smooth',
                top: document.documentElement.scrollHeight,
            });
        });
    }

    public async marksLastStep(): Promise<void> {
        await this.marksStep(this.steps.last());
    }

    private async marksStep(step: Locator): Promise<void> {
        await expect(step, 'the step in view is marked').toHaveAttribute(
            'aria-current',
            'step',
        );
    }

    public async leaveNote(note: string): Promise<void> {
        await this.note.fill(note);
    }

    public async choices(): Promise<Choices> {
        return {
            isAgreed: await this.page.locator('#mino_pickup_ack').isChecked(),
            moment: await this.moment.inputValue(),
            name: await this.page.locator('#billing_first_name').inputValue(),
            note: await this.note.inputValue(),
            payment: await this.page
                .locator('input[name="payment_method"]:checked')
                .inputValue(),
            phone: await this.page.locator('#billing_phone').inputValue(),
        };
    }

    public async stillHolds(chosen: Choices): Promise<void> {
        await expect
            .poll(() => this.choices(), {
                message: 'the customer finds every choice back',
            })
            .toEqual(chosen);
    }

    public async asksConsentAgain(chosen: Choices): Promise<void> {
        await this.stillHolds({ ...chosen, isAgreed: false });
    }

    public async openCardFields(): Promise<void> {
        await this.choosePayment(Payment.Card);
        await expect
            .poll(async () => (await this.cardFields.boundingBox())?.height, {
                message: 'the card fields are open',
            })
            .toBeGreaterThan(LEAST_CARD_FIELDS);
        await this.isSettled();
    }

    public async leaveCardFieldsFor(payment: PaymentName): Promise<void> {
        await this.filmFold(payment);
        await this.choosePayment(payment);
        await expect(this.cardFields).toBeHidden();
        await this.isSettled();
        const frames = await this.page.evaluate(
            () => window.e2eFoldFrames ?? [],
        );
        const [first] = frames;
        expect(first?.height, 'the fold was filmed').toBeGreaterThan(
            LEAST_CARD_FIELDS,
        );
        expect(
            frames.filter(
                ({ top }) => !first || Math.abs(top - first.top) > STILL,
            ),
            'the chosen payment stays in its place',
        ).toEqual([]);
        expect(
            frames.filter(
                ({ height }) => height > 0 && height < LEAST_CARD_FIELDS,
            ).length,
            'the card fields fold away softly',
        ).toBeGreaterThan(0);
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

    private async filmFold(payment: PaymentName): Promise<void> {
        await this.page.evaluate(
            ({ choice, fields }) => {
                const frames: FoldFrame[] = (window.e2eFoldFrames = []);
                const look = (): void => {
                    const label = document.querySelector(choice);
                    const box = document.querySelector<HTMLElement>(fields);
                    if (label && box) {
                        frames.push({
                            height: box.offsetHeight,
                            top: label.getBoundingClientRect().top,
                        });
                    }
                    requestAnimationFrame(look);
                };
                document.addEventListener('pointerdown', look, {
                    capture: true,
                    once: true,
                });
            },
            {
                choice: `label[for="payment_method_${payment}"]`,
                fields: `.payment_box.payment_method_${Payment.Card}`,
            },
        );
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
