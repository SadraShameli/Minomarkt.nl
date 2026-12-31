import {
    PaymentChoice,
    type RefundAnswer,
} from '@minomarkt/tests/fakes/mollie/store';
import { expect, type Page } from '@playwright/test';

import { readSetting } from './settings.ts';

const PAY_TIME = 30_000;
const REAL_PAGE = 'https://www.mollie.com/checkout/';
const REAL_TEST_PAGE = /^https:\/\/www\.mollie\.com\/checkout\/test-mode/;

const REAL_CHOICES: ReadonlySet<PaymentChoice> = new Set([
    PaymentChoice.Canceled,
    PaymentChoice.Expired,
    PaymentChoice.Failed,
    PaymentChoice.Paid,
]);

export class MolliePage {
    public constructor(private readonly page: Page) {}

    public async choose(choice: PaymentChoice): Promise<void> {
        await ((await this.opensPretendPage())
            ? this.page
                  .locator(`button[name="choice"][value="${choice}"]`)
                  .click({ noWaitAfter: true })
            : this.answerOnRealPage(choice));
    }

    public async answer(choice: PaymentChoice): Promise<void> {
        await this.choose(choice);
        await this.page.waitForURL(`${readSetting('SITE_ADDRESS')}/**`, {
            timeout: PAY_TIME,
        });
    }

    public async interruptReturn(
        choice: PaymentChoice,
        origin: string,
    ): Promise<void> {
        const back = (url: URL) =>
            url.origin === origin &&
            url.pathname.includes('/bestelling-ontvangen/');
        await this.page.route(back, (route) => route.abort('aborted'));
        const [request] = await Promise.all([
            this.page.waitForRequest((req) => back(new URL(req.url()))),
            this.choose(choice),
        ]);
        if (!new URL(request.url()).searchParams.get('code')) {
            throw new Error('Missing private order key on the return');
        }
    }

    public async answerRefunds(answer: RefundAnswer): Promise<void> {
        if (!(await this.opensPretendPage())) {
            throw new Error(
                'Only the pretend Mollie can refuse a refund, and this shop uses the real one.',
            );
        }
        await this.page.locator('select[name="answer"]').selectOption(answer);
        const saved = this.page.waitForResponse(
            (response) =>
                response.request().method() === 'POST' &&
                new URL(response.url()).pathname.endsWith('/actions'),
        );
        await this.page
            .locator('button[name="action"][value="refund_answer"]')
            .click();
        await saved;
        await expect(this.page.locator('select[name="answer"]')).toHaveValue(
            answer,
        );
    }

    private async answerOnRealPage(choice: PaymentChoice): Promise<void> {
        if (!REAL_CHOICES.has(choice)) {
            throw new Error(
                `Only the pretend Mollie can answer "${choice}", and this shop uses the real one.`,
            );
        }
        const bank = this.page.locator('button[name="issuer"]').first();
        const states = this.page.locator('input[name="final_state"]').first();
        const ideal = this.page.getByText('iDEAL | Wero', { exact: true });
        await expect(bank.or(states).or(ideal)).toBeVisible();
        if (await ideal.isVisible()) {
            await ideal.click();
            await expect(bank.or(states)).toBeVisible();
        }
        if (await bank.isVisible()) {
            await bank.click();
        }
        await this.page.waitForURL(REAL_TEST_PAGE);
        const state = this.page.locator(
            `input[name="final_state"][value="${choice}"]`,
        );
        await this.page.locator('label', { has: state }).click();
        await expect(state).toBeChecked();
        await this.page
            .locator('button[name="submit"]')
            .click({ noWaitAfter: true });
    }

    private async opensPretendPage(): Promise<boolean> {
        const pretend = URL.parse(process.env.MOLLIE_API_ENDPOINT ?? '');
        const isPretend = ({ origin }: URL): boolean =>
            origin === pretend?.origin;
        await this.page.waitForURL(
            (address) =>
                isPretend(address) || address.href.startsWith(REAL_PAGE),
            { timeout: PAY_TIME },
        );
        return isPretend(new URL(this.page.url()));
    }
}
