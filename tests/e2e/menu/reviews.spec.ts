import { randomUUID } from 'node:crypto';

import { customers } from '@minomarkt/infra/start-data/data/customers';
import { ReviewState } from '@minomarkt/shared/values/people';
import type { Locator, Page } from '@playwright/test';
import { z } from 'zod';

import { AccountPage } from '../account/account-page.ts';
import { readSetting } from '../fixtures/settings.ts';
import { expect, test } from '../fixtures/shop.ts';
import { dishPage, LONGEST_CACHE_MS, ONE_PROJECT } from './shop-data.ts';

const THANKS =
    'Bedankt voor je beoordeling! We controleren elke beoordeling voordat deze online komt.';
const TOO_OFTEN =
    'Je hebt het afgelopen uur al een paar beoordelingen geplaatst. Probeer het later opnieuw.';
const PER_HOUR = 5;
const LOOK_AGAIN_MS = 5000;

const Reviews = z.object({
    reviews: z.array(
        z.object({
            id: z.string(),
            realBuyer: z.boolean(),
            text: z.string().nullable(),
        }),
    ),
});

async function openForm(page: Page, address: string): Promise<Locator> {
    await page.goto(address);
    await page.locator('#reviews').evaluate((reviews) => {
        reviews.scrollIntoView({ behavior: 'instant' });
    });
    const form = page.getByRole('form', { name: 'Schrijf een beoordeling' });
    await expect(form).toBeVisible();
    return form;
}

function ownText(): string {
    return `Verzonnen mening ${randomUUID().slice(0, 8)}`;
}

async function choose(form: Locator, text: string): Promise<void> {
    await form.getByRole('radio', { name: '4 sterren' }).click();
    await form.getByLabel('Wat vond je ervan?').fill(text);
}

async function introduce(form: Locator): Promise<void> {
    await form.getByLabel('Naam').fill('Verzonnen Gast');
    await form.getByLabel('E-mailadres').fill('gast@example.test');
}

async function send(form: Locator): Promise<void> {
    await form.getByRole('button', { name: 'Beoordeling versturen' }).click();
}

async function findWaiting(owner: Page, text: string) {
    const answer = await owner.request.get('/admin/shop/reviews', {
        params: { state: ReviewState.Waiting },
    });
    return Reviews.parse(await answer.json()).reviews.find(
        (review) => review.text === text,
    );
}

async function decide(
    owner: Page,
    id: string,
    seen: ReviewState,
    state: ReviewState,
): Promise<void> {
    const answer = await owner.request.post(`/admin/shop/reviews/${id}`, {
        data: { seen, state },
    });
    expect(answer.ok(), await answer.text()).toBe(true);
}

test('a visitor sends a review that waits for approval', async ({
    ownerPage,
    page,
}) => {
    const text = ownText();
    const form = await openForm(page, dishPage('burger-moestuin'));
    await choose(form, text);
    await introduce(form);
    await send(form);
    await expect(page.getByText(THANKS)).toBeVisible();
    await page.reload();
    await expect(page.getByText(text)).toHaveCount(0);
    const waiting = await findWaiting(ownerPage, text);
    expect(waiting?.realBuyer).toBe(false);
});

test('each field says what is wrong and keeps what was typed', async ({
    page,
}) => {
    const form = await openForm(page, dishPage('burger-moestuin'));
    await send(form);
    for (const fault of [
        'Kies een aantal sterren.',
        'Vul je beoordeling in.',
        'Vul je naam in.',
        'Vul je e-mailadres in.',
    ]) {
        await expect(form.getByText(fault)).toBeVisible();
    }
    await choose(form, 'Nog niet af');
    await form.getByLabel('Naam').fill('Verzonnen Gast');
    await form.getByLabel('E-mailadres').fill('gast@');
    await send(form);
    await expect(
        form.getByText('Vul een geldig e-mailadres in.'),
    ).toBeVisible();
    await expect(form.getByRole('radio', { name: '4 sterren' })).toBeChecked();
    await expect(form.getByLabel('Wat vond je ervan?')).toHaveValue(
        'Nog niet af',
    );
    await expect(form.getByLabel('Naam')).toHaveValue('Verzonnen Gast');
});

test('the stars can be chosen with the keys only', async ({ page }) => {
    const form = await openForm(page, dishPage('burger-moestuin'));
    await form.getByRole('radio', { name: '1 ster' }).focus();
    await page.keyboard.press('Space');
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('ArrowRight');
    await expect(form.getByRole('radio', { name: '3 sterren' })).toBeChecked();
});

test('a filled hidden field looks sent but reaches nobody', async ({
    ownerPage,
    page,
}) => {
    const text = ownText();
    const form = await openForm(page, dishPage('burger-moestuin'));
    await choose(form, text);
    await introduce(form);
    await form.locator('#review-trap').evaluate((field) => {
        (field as HTMLInputElement).value = 'verzonnen';
    });
    await send(form);
    await expect(page.getByText(THANKS)).toBeVisible();
    expect(await findWaiting(ownerPage, text)).toBeUndefined();
});

test('the sixth review within an hour is refused', async ({ page }) => {
    test.slow();
    for (let turn = 0; turn <= PER_HOUR; turn += 1) {
        const form = await openForm(page, dishPage('burger-moestuin'));
        await choose(form, ownText());
        await introduce(form);
        await send(form);
        await expect(
            page.getByText(turn < PER_HOUR ? THANKS : TOO_OFTEN),
        ).toBeVisible();
    }
});

test('a buyer is marked after approval, with the answer of the shop', async ({
    messages,
    ownerPage,
    page,
}, { project }) => {
    test.skip(
        project.name !== ONE_PROJECT,
        'An approved review counts for the whole shop.',
    );
    test.setTimeout(3 * LONGEST_CACHE_MS);
    const noor = customers.find(({ key }) => key === 'noor');
    const text = ownText();
    await new AccountPage(page, messages).signIn(
        noor?.email ?? '',
        readSetting('LOCAL_CUSTOMER_PASSWORD'),
    );
    const form = await openForm(page, dishPage('pudding-schemer'));
    await expect(form.getByLabel('Naam')).toBeHidden();
    await choose(form, text);
    await send(form);
    await expect(page.getByText(THANKS)).toBeVisible();

    const waiting = await findWaiting(ownerPage, text);
    expect(waiting?.realBuyer).toBe(true);
    const id = waiting?.id ?? '';
    await decide(ownerPage, id, ReviewState.Waiting, ReviewState.Approved);
    try {
        const answered = await ownerPage.request.post(
            `/admin/shop/reviews/${id}`,
            { data: { answer: 'Fijn om te lezen.', seen: null } },
        );
        expect(answered.ok()).toBe(true);
        const review = page
            .getByRole('region', { name: 'Beoordelingen' })
            .getByRole('listitem')
            .filter({ hasText: text });
        await expect(async () => {
            await page.reload();
            await expect(review).toContainText('Fijn om te lezen.', {
                timeout: LOOK_AGAIN_MS,
            });
        }).toPass({ timeout: LONGEST_CACHE_MS });
        await expect(review).toContainText('Geverifieerde koper');
        await expect(
            review.getByRole('img', { name: '4 van 5 sterren' }),
        ).toBeVisible();
        await expect(
            page.getByRole('link', { name: /beoordeling/ }).first(),
        ).toHaveAttribute('href', '#reviews');
    } finally {
        await decide(ownerPage, id, ReviewState.Approved, ReviewState.Refused);
    }
});

test('the key of a review link leaves the address', async ({ page }) => {
    await page.goto(`${dishPage('burger-moestuin')}?key=verzonnen-sleutel`);
    await expect(page).toHaveURL(dishPage('burger-moestuin'));
});
