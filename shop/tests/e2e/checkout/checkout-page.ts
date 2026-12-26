import type { Locator, Page } from '@playwright/test';

import type { dishes } from '../../../infra/start-data/data/dishes.ts';
import { expect } from '../fixtures/shop.ts';
import { OrderSteps } from '../menu/order-steps.ts';
import { dishPage } from '../menu/shop-data.ts';

export const Way = {
    Card: 'Kaart',
    Cash: 'Contant bij afhalen',
    Ideal: 'iDEAL | Wero',
} as const;

export type Way = (typeof Way)[keyof typeof Way];

type DishKey = (typeof dishes)[number]['key'];

export interface Choices {
    readonly day: string | null;
    readonly firstName: string;
    readonly isConfirmed: boolean;
    readonly note: string;
    readonly phone: string;
    readonly time: string;
    readonly way: string | null;
}

const ORDER_TIME = 60_000;
const RECEIVED = /\/afrekenen\/order-received\/(\d+)\//;

export class CheckoutPage {
    public readonly box: Locator;
    public readonly days: Locator;
    public readonly firstName: Locator;
    public readonly form: Locator;
    public readonly note: Locator;
    public readonly phone: Locator;
    public readonly steps: Locator;
    public readonly submit: Locator;
    public readonly time: Locator;
    public readonly ways: Locator;

    public constructor(public readonly page: Page) {
        this.form = page.getByRole('form', { name: 'Afrekenen' });
        this.box = this.form.getByRole('checkbox', {
            name: /zelf moet ophalen/,
        });
        this.days = this.form.getByRole('radiogroup', { name: /Datum/ });
        this.firstName = this.form.getByRole('textbox', { name: 'Voornaam' });
        this.note = this.form.getByRole('textbox', { name: 'Opmerkingen' });
        this.phone = this.form.getByRole('textbox', { name: 'Telefoon' });
        this.steps = page.getByRole('navigation', { name: 'Stappen' });
        this.submit = this.form.locator('button[type=submit]');
        this.time = this.form.getByRole('combobox', { name: /Tijdstip/ });
        this.ways = this.form.getByRole('radiogroup', {
            name: 'Betaalmethode',
        });
    }

    public async order(key: DishKey): Promise<void> {
        const steps = new OrderSteps(this.page);
        const before = await steps.count();
        await steps.open(dishPage(key));
        await steps.submit.click();
        await steps.isGone();
        await steps.cartHolds(before + 1);
    }

    public async open(): Promise<void> {
        await this.page.goto('/afrekenen/');
        await expect(this.submit).toBeVisible();
    }

    public async start(key: DishKey): Promise<void> {
        await this.order(key);
        await this.open();
    }

    public async fill(way: Way = Way.Cash): Promise<void> {
        await this.firstName.fill('Noor');
        await this.phone.fill('0612345678');
        await this.choose(way);
        await this.confirm();
    }

    public async choose(way: Way): Promise<void> {
        await this.ways.getByRole('radio', { name: way }).click();
        await expect(this.ways.getByRole('radio', { name: way })).toBeChecked();
    }

    public async confirm(): Promise<void> {
        await this.box.click();
        await expect(this.box).toBeChecked();
    }

    public async chooseDay(place: number): Promise<void> {
        const day = this.days.getByRole('radio').nth(place);
        await day.click();
        await expect(day).toBeChecked();
    }

    public async chooseTime(start: string): Promise<void> {
        await this.time.selectOption(start);
        await expect(this.time).toHaveValue(start);
    }

    public async choices(): Promise<Choices> {
        return {
            day: await this.days
                .getByRole('radio', { checked: true })
                .getAttribute('aria-label'),
            firstName: await this.firstName.inputValue(),
            isConfirmed: await this.box.isChecked(),
            note: await this.note.inputValue(),
            phone: await this.phone.inputValue(),
            time: await this.time.inputValue(),
            way: await this.ways
                .getByRole('radio', { checked: true })
                .evaluate(
                    (radio) => radio.closest('label')?.textContent ?? null,
                ),
        };
    }

    public async holds(chosen: Choices): Promise<void> {
        await expect.poll(() => this.choices()).toEqual(chosen);
    }

    public async marks(step: string): Promise<void> {
        await expect(
            this.steps.getByRole('link', { name: step }),
        ).toHaveAttribute('aria-current', 'step');
    }

    public async place(): Promise<string> {
        await this.submit.click();
        return this.received();
    }

    public async received(): Promise<string> {
        await this.page.waitForURL(RECEIVED, { timeout: ORDER_TIME });
        return RECEIVED.exec(this.page.url())?.[1] ?? '';
    }

    public async isReceived(): Promise<void> {
        await expect(
            this.page.getByRole('heading', { name: 'Bestelling geplaatst!' }),
        ).toBeVisible();
    }
}
