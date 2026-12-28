import { addDays, dayOf } from '@minomarkt/shared/dates';
import type { Dish } from '@minomarkt/shared/shapes/catalogue';
import { expect, type Locator, type Page } from '@playwright/test';
import { z } from 'zod';

import { dashboard, inDatabase } from '../access/own-staff.ts';
import { OWN_COUPON } from '../fixtures/store.ts';
import { OrderSteps } from '../menu/order-steps.ts';
import { dishPage } from '../menu/shop-data.ts';
import { forgetSharedLimits } from '../requests/requests.ts';
import { sendConfirmed } from '../settings/settings-page.ts';

const CART = '/winkelmandje/';
const CHECKOUT = '/afrekenen/';
const EUROS = /(\d+),(\d{2})/;
export const REST_AFTER_PRESS_MS = 600;

const NO_CONDITIONS = {
    allowedEmails: [],
    maximumCents: null,
    maximumPieces: null,
    minimumCents: null,
    notCategoryIds: [],
    notDishIds: [],
    notWithOffers: false,
    onlyCategoryIds: [],
    onlyDishIds: [],
    standsAlone: false,
    timesInTotal: null,
    timesPerPerson: null,
};

const Customers = z.object({
    customers: z.array(z.object({ id: z.string() })),
});

const TEN_PERCENT = { kind: 'percent', percentHundredths: 1000 };
export const TWO_EUROS = { amountCents: 200, kind: 'fixed' };

export async function makeCoupon(
    owner: Page,
    {
        conditions = {},
        discount = TEN_PERCENT,
        startsOn = null,
    }: {
        readonly conditions?: Partial<
            Record<keyof typeof NO_CONDITIONS, unknown>
        >;
        readonly discount?: object;
        readonly startsOn?: string | null;
    } = {},
): Promise<string> {
    const code = `${OWN_COUPON}${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
    await forgetSharedLimits();
    await sendConfirmed(owner, '/admin/shop/coupons', {
        code,
        conditions: { ...NO_CONDITIONS, ...conditions },
        discount,
        endsOn: null,
        startsOn,
    });
    return code;
}

export async function makeExpiredCoupon(owner: Page): Promise<string> {
    const code = await makeCoupon(owner, {
        startsOn: addDays(dayOf(new Date()), -2),
    });
    await inDatabase(
        (sql) =>
            sql`update "promotion_campaign" set "ends_at" = now() - interval '1 day' where "id" in (select "campaign_id" from "promotion" where "code" = ${code})`,
    );
    return code;
}

export async function givePoints(
    owner: Page,
    email: string,
    points: number,
): Promise<void> {
    const answer = await owner.request.get(dashboard('/admin/customers'), {
        params: { email, fields: 'id', has_account: 'true' },
    });
    const [customer] = Customers.parse(await answer.json()).customers;
    await sendConfirmed(owner, `/admin/shop/customers/${customer?.id}/points`, {
        points,
        reason: 'Verzonnen punten',
    });
}

function centsIn(text: string): number {
    const [, euros, cents] = EUROS.exec(text) ?? [];
    if (euros === undefined || cents === undefined) {
        throw new Error(`"${text}" holds no amount.`);
    }
    return Number(euros) * 100 + Number(cents);
}

export class DiscountSteps {
    public readonly apply: Locator;
    public readonly discounts: Locator;
    public readonly field: Locator;
    public readonly summary: Locator;

    public constructor(public readonly page: Page) {
        this.summary = page.getByRole('complementary', {
            name: /^(?:Overzicht|Jouw bestelling)$/,
        });
        this.apply = this.summary.getByRole('button', { name: 'Toepassen' });
        this.discounts = this.summary.getByRole('list', {
            name: 'Kortingscode',
        });
        this.field = this.summary.getByRole('textbox', {
            name: 'Kortingscode',
        });
    }

    public async order(dish: Dish, pieces = 1): Promise<void> {
        const steps = new OrderSteps(this.page);
        const before = await steps.count();
        await this.page.goto(dishPage(dish));
        const more = this.page
            .getByRole('button', { name: 'Verhogen' })
            .filter({ visible: true })
            .first();
        for (let turn = 1; turn < pieces; turn += 1) {
            await more.click();
        }
        await steps.orderButton().click();
        await steps.cartHolds(before + pieces);
    }

    public async openCart(): Promise<void> {
        await this.page.clock.install();
        await this.page.goto(CART);
        await expect(this.field).toBeVisible();
    }

    public async openCheckout(): Promise<void> {
        await this.page.clock.install();
        await this.page.goto(CHECKOUT);
        await expect(this.field).toBeVisible();
    }

    public async use(code: string): Promise<void> {
        await this.field.fill(code);
        await this.page.clock.fastForward(REST_AFTER_PRESS_MS);
        await this.apply.click();
    }

    public async applied(code: string): Promise<void> {
        await this.use(code);
        await expect(this.takeOffButton(code)).toBeVisible();
    }

    public async refused(code: string, reason: string): Promise<void> {
        await this.use(code);
        await expect(this.summary.getByRole('alert')).toHaveText(reason);
        await expect(this.field).toHaveValue(code);
        await expect(this.field).toBeFocused();
        await expect(this.field).toHaveAccessibleDescription(reason);
    }

    public takeOffButton(code: string): Locator {
        return this.discounts.getByRole('button', {
            name: `Verwijder Kortingscode ${code.toUpperCase()}`,
        });
    }

    public row(label: string): Locator {
        return this.summary
            .locator('dl > div')
            .filter({
                has: this.page.locator('dt', {
                    hasText: new RegExp(`^${label}`),
                }),
            })
            .locator('dd');
    }

    public async cents(label: string): Promise<number> {
        await this.isSettled();
        return centsIn(await this.row(label).innerText());
    }

    public async costs(cents: number): Promise<void> {
        await expect.poll(() => this.cents('Totaal')).toBe(cents);
    }

    public line(name: string): Locator {
        return this.page
            .getByRole('main')
            .getByRole('listitem')
            .filter({ hasText: name })
            .first();
    }

    public async lessOf(name: string): Promise<void> {
        await this.line(name).getByRole('button', { name: 'Verlagen' }).click();
    }

    public async moreOf(name: string): Promise<void> {
        await this.line(name).getByRole('button', { name: 'Verhogen' }).click();
    }

    public async says(text: RegExp | string): Promise<void> {
        await expect(
            this.page.getByText(text).filter({ visible: true }).first(),
        ).toBeVisible();
    }

    private async isSettled(): Promise<void> {
        await expect(this.summary.locator('[aria-busy=true]')).toHaveCount(0);
    }
}
