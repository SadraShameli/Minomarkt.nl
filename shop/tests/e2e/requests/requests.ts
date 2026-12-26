import { randomUUID } from 'node:crypto';

import type { Page } from '@playwright/test';

import { expect } from '../fixtures/shop.ts';

export const NO_SCRIPT_REST_MS = 3500;

export function inventEmail(name = 'gast'): string {
    return `${name}+${randomUUID().slice(0, 8)}@example.test`;
}

export function inventName(): string {
    return `Verzonnen Gast ${randomUUID().slice(0, 8)}`;
}

export function inDays(days: number): string {
    const date = new Date(Date.now() + days * 24 * 60 * 60 * 1000);
    return new Intl.DateTimeFormat('nl-NL', {
        day: '2-digit',
        month: '2-digit',
        timeZone: 'Europe/Amsterdam',
        year: 'numeric',
    })
        .format(date)
        .replaceAll('-', '/');
}

export function formWith(page: Page, button: string) {
    return page
        .getByRole('main')
        .locator('form')
        .filter({ has: page.getByRole('button', { name: button }) });
}

export async function fillContact(
    page: Page,
    { email = inventEmail(), message = 'Zijn jullie open?', name = '' } = {},
): Promise<void> {
    await page.goto('/contact/');
    const form = formWith(page, 'Versturen');
    await form.getByLabel('Naam').fill(name);
    await form.getByLabel('E-mailadres').fill(email);
    await form.getByLabel('Bericht').fill(message);
}

export async function fillTrap(page: Page): Promise<void> {
    await formWith(page, 'Versturen')
        .locator('input[name="mino_website"]')
        .evaluate((field: HTMLInputElement) => {
            field.value = 'spam';
        });
}

export async function sendContact(
    page: Page,
    content: Parameters<typeof fillContact>[1],
): Promise<void> {
    await fillContact(page, content);
    await formWith(page, 'Versturen')
        .getByRole('button', { name: 'Versturen' })
        .click();
    await expect(
        page.getByText('We nemen zo snel mogelijk contact met je op.'),
    ).toBeVisible();
}

export async function signUp(page: Page, email: string): Promise<void> {
    const form = page
        .getByRole('contentinfo')
        .locator('form')
        .filter({ has: page.getByRole('button', { name: 'Aanmelden' }) });
    await form.getByLabel('E-mailadres').fill(email);
    await form.getByRole('button', { name: 'Aanmelden' }).click();
}
