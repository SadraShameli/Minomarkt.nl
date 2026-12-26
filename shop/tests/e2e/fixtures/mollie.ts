import { expect, type Page } from '@playwright/test';

import { readSetting } from './settings.ts';

export const MollieAnswer = {
    Cancelled: 'canceled',
    Expired: 'expired',
    Failed: 'failed',
    Paid: 'paid',
} as const;

export type MollieAnswer = (typeof MollieAnswer)[keyof typeof MollieAnswer];

export const PretendAnswer = {
    ...MollieAnswer,
    Double: 'double',
    Late: 'late',
    None: 'no-answer',
    RefundQueued: 'refund-queued',
    RefundRefused: 'refund-refused',
} as const;

export type PretendAnswer = (typeof PretendAnswer)[keyof typeof PretendAnswer];

const PAY_TIME = 30_000;
const REAL_PAGE = /^https:\/\/www\.mollie\.com\/checkout\//;
const REAL_TEST_PAGE = /^https:\/\/www\.mollie\.com\/checkout\/test-mode/;

export class MolliePage {
    public constructor(private readonly page: Page) {}

    public async answer(answer: MollieAnswer): Promise<void> {
        if (await this.opensPretendPage()) {
            await this.choose(answer);
            return;
        }
        const bank = this.page.locator('button[name="issuer"]').first();
        const choices = this.page.locator('input[name="final_state"]').first();
        await expect(bank.or(choices)).toBeVisible();
        if (await bank.isVisible()) {
            await bank.click();
        }
        await this.page.waitForURL(REAL_TEST_PAGE);
        await this.choose(answer);
    }

    public async answerOnlyPretend(answer: PretendAnswer): Promise<void> {
        if (!(await this.opensPretendPage())) {
            throw new Error(
                `Only the pretend Mollie can answer "${answer}", and this shop uses the real one.`,
            );
        }
        await this.choose(answer);
    }

    private async choose(answer: PretendAnswer): Promise<void> {
        const choice = this.page.locator(
            `input[name="final_state"][value="${answer}"]`,
        );
        await this.page.locator('label', { has: choice }).click();
        await expect(choice).toBeChecked();
        await this.page.locator('button[name="submit"]').click();
        await this.page.waitForURL(`${readSetting('SITE_ADDRESS')}/**`, {
            timeout: PAY_TIME,
        });
    }

    private async opensPretendPage(): Promise<boolean> {
        const port = process.env.MOLLIE_PORT;
        const isPretend = ({ hostname, port: found }: URL): boolean =>
            hostname === 'localhost' && found !== '' && found === port;
        await this.page.waitForURL(
            (address) => isPretend(address) || REAL_PAGE.test(address.href),
            { timeout: PAY_TIME },
        );
        return isPretend(new URL(this.page.url()));
    }
}
