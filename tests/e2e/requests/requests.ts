import { LimitName } from '@minomarkt/shared/limits';
import type { Page } from '@playwright/test';

import { limitKeyOf } from '../fixtures/limits.ts';
import { readSetting } from '../fixtures/settings.ts';
import { expect } from '../fixtures/shop.ts';

const FILLING_IN_MS = 3500;

const SHARED_LIMITS = [
    'form_mail_total',
    'doubtful_form_mail',
    'admin_interaction',
    'admin_personal_data',
] as const;

const INVITATIONS = 'limit:newsletter_invite_total:';
const INVITATIONS_PER_DAY = 100;
const TURN = 'browser-tests:newsletter';
const TURN_SECONDS = 120;
const LOOK_AGAIN_MS = 500;

async function withLocalRedis<Result>(
    work: (redis: Bun.RedisClient) => Promise<Result>,
): Promise<Result> {
    const redis = new Bun.RedisClient(readSetting('REDIS_URL'));
    try {
        return await work(redis);
    } finally {
        redis.close();
    }
}

export function forgetSharedLimits(): Promise<void> {
    return withLocalRedis(async (redis) => {
        for (const limit of SHARED_LIMITS) {
            const keys = await redis.keys(`limit:${limit}:*`);
            await Promise.all(keys.map((key) => redis.del(key)));
        }
    });
}

export function startedEarlier(visitor: string): Promise<void> {
    const key = `request-start:${limitKeyOf(LimitName.FormStart, visitor)}`;
    return withLocalRedis(async (redis) => {
        await expect.poll(() => redis.exists(key)).toBe(true);
        const startedAt = Number(await redis.get(key));
        await redis.set(key, String(startedAt - FILLING_IN_MS), 'KEEPTTL');
    });
}

export function inNewsletterTurn(work: () => Promise<void>): Promise<void> {
    return withLocalRedis(async (redis) => {
        const mine = crypto.randomUUID();
        await expect
            .poll(() => redis.set(TURN, mine, 'NX', 'EX', TURN_SECONDS), {
                intervals: [LOOK_AGAIN_MS],
                timeout: TURN_SECONDS * 1000,
            })
            .toBe('OK');
        try {
            await work();
        } finally {
            if ((await redis.get(TURN)) === mine) {
                await redis.del(TURN);
            }
        }
    });
}

export function withFullDay(work: () => Promise<void>): Promise<void> {
    return withLocalRedis(async (redis) => {
        const [key] = await redis.keys(`${INVITATIONS}*`);
        if (key === undefined) {
            throw new Error('Send one invitation before the day is full');
        }
        const sent = (await redis.get(key)) ?? '0';
        await redis.set(key, String(INVITATIONS_PER_DAY), 'KEEPTTL');
        try {
            await work();
        } finally {
            await redis.set(key, sent, 'KEEPTTL');
        }
    });
}

export async function openList(
    page: Page,
    question: Readonly<Record<string, string>>,
): Promise<void> {
    await forgetSharedLimits();
    await page.goto(`/app/aanvragen?${new URLSearchParams(question)}`);
}

export function inventEmail(name = 'gast'): string {
    return `${name}+${crypto.randomUUID().slice(0, 8)}@example.test`;
}

export function inventName(): string {
    return `Verzonnen Gast ${crypto.randomUUID().slice(0, 8)}`;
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
