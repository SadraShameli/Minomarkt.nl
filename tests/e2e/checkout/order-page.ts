import type { PlacedOrder } from '@minomarkt/shared/shapes/order';
import type { Locator, Page } from '@playwright/test';

import { inDatabase } from '../access/own-staff.ts';
import { expect } from '../fixtures/shop.ts';
import { expectNothingSideways } from '../fixtures/sideways.ts';

export const OrderTitle = {
    Cancelled: 'Bestelling geannuleerd',
    Expired: 'Niet betaald',
    Failed: 'Betaling niet gelukt',
    Hidden: 'Bestelling niet te zien',
    Open: 'Betaling nog niet ontvangen',
    Placed: 'Bestelling geplaatst!',
    Ready: 'Klaar voor afhalen',
    Waiting: 'We wachten op je betaling',
} as const;

export type OrderTitle = (typeof OrderTitle)[keyof typeof OrderTitle];

const HOLD_ENDS_WITHIN = 150_000;

export class OrderPage {
    public readonly main: Locator;
    public readonly news: Locator;
    public readonly payButton: Locator;
    public readonly ways: Locator;

    public constructor(public readonly page: Page) {
        this.main = page.getByRole('main');
        this.news = this.main.locator('[aria-live=polite]');
        this.payButton = page
            .getByRole('form', { name: 'Betaling afronden' })
            .locator('button[type=submit]');
        this.ways = page.getByRole('radiogroup', { name: 'Betaalmethode' });
    }

    public async open({ address }: Pick<PlacedOrder, 'address'>) {
        await this.page.goto(address);
    }

    public async says(title: OrderTitle, timeout?: number): Promise<void> {
        await expect(
            this.page.getByRole('heading', {
                exact: true,
                level: 1,
                name: title,
            }),
        ).toBeVisible(timeout === undefined ? {} : { timeout });
    }

    public link(name: string): Locator {
        return this.main.getByRole('link', { exact: true, name });
    }

    public button(name: string): Locator {
        return this.main.getByRole('button', { exact: true, name });
    }

    public async payWith(way: string): Promise<void> {
        await this.ways.getByRole('radio', { name: way }).click();
        await this.payButton.click();
    }

    public async cancel(): Promise<void> {
        await this.button('Bestelling annuleren').click();
        await this.page
            .getByRole('alertdialog')
            .getByRole('button', { name: 'Bestelling annuleren' })
            .click();
    }

    public async endHold({
        address,
        orderId,
    }: Pick<PlacedOrder, 'address' | 'orderId'>): Promise<void> {
        await inDatabase(
            (sql) => sql`
                with "ended" as (
                    update "pickup_booking"
                    set "hold_until" = now() - interval '1 minute'
                    where "order_id" = ${orderId}
                )
                update "order_record"
                set "hold_until" = now() - interval '1 minute'
                where "order_id" = ${orderId}
                returning "id"
            `,
        );
        await expect(async () => {
            await this.open({ address });
            await this.says(OrderTitle.Expired, 1000);
        }).toPass({ intervals: [5000], timeout: HOLD_ENDS_WITHIN });
    }

    public async fitsOnScreen(): Promise<void> {
        await expectNothingSideways(this.page);
    }

    public async namesEverything(): Promise<void> {
        const parts = this.main.locator(
            'a, button, [role=radio], [role=radiogroup], nav',
        );
        for (const part of await parts.filter({ visible: true }).all()) {
            await expect(part).toHaveAccessibleName(/\S/);
        }
    }
}
