import { expect, type Page } from '@playwright/test';

import type { Hand } from './hand.ts';

import { SITE } from '../server/run.ts';

export const BankAnswer = {
    Cancelled: 'canceled',
    Failed: 'failed',
    Paid: 'paid',
} as const;

type BankAnswerName = (typeof BankAnswer)[keyof typeof BankAnswer];

const BANK = /^https:\/\/www\.mollie\.com\/checkout\//;
const TEST_BANK = /^https:\/\/www\.mollie\.com\/checkout\/test-mode/;
const BANK_TIME = 25_000;

export class TestBank {
    public constructor(
        private readonly page: Page,
        private readonly hand: Hand,
    ) {}

    public async isOpen(): Promise<void> {
        await this.page.waitForURL(BANK, {
            timeout: BANK_TIME,
            waitUntil: 'domcontentloaded',
        });
    }

    public async answer(answer: BankAnswerName): Promise<void> {
        await this.isOpen();
        await this.hand.press(
            this.page.locator('button[name="issuer"]').first(),
        );
        await this.page.waitForURL(TEST_BANK, {
            waitUntil: 'domcontentloaded',
        });
        const choice = this.page.locator(
            `input[name="final_state"][value="${answer}"]`,
        );
        await this.hand.press(this.page.locator('label', { has: choice }));
        await expect(choice).toBeChecked();
        await this.hand.press(this.page.locator('button[name="submit"]'));
        await this.page.waitForURL(`${SITE.origin}/**`, {
            timeout: BANK_TIME,
            waitUntil: 'domcontentloaded',
        });
    }
}
