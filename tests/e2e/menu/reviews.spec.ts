import { Locale } from '@minomarkt/shared/values/locale';
import { MessageKind } from '@minomarkt/shared/values/message-kinds';
import { WayToPay } from '@minomarkt/shared/values/order';
import { ReviewState } from '@minomarkt/shared/values/people';
import type { Locator, Page } from '@playwright/test';
import { z } from 'zod';

import { AccountPage } from '../account/account-page.ts';
import { addEarlierOrders } from '../account/customer-orders.ts';
import { handOver } from '../customers/invented.ts';
import { openIn } from '../languages/in-language.ts';
import { expect, test } from './own-menu.ts';
import { dishPage, LONGEST_CACHE_MS, ONE_PROJECT } from './shop-data.ts';

const THANKS =
    'Bedankt voor je beoordeling! We controleren elke beoordeling voordat deze online komt.';
const TOO_OFTEN =
    'Je hebt vandaag al een paar beoordelingen geplaatst. Probeer het morgen opnieuw.';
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
    return `Verzonnen mening ${crypto.randomUUID().slice(0, 8)}`;
}

async function choose(form: Locator, text: string): Promise<void> {
    const stars = form.getByRole('radio', { name: '4 sterren' });
    await stars.press('Space');
    await expect(stars).toBeChecked();
    await form.getByLabel('Wat vond je ervan?').fill(text);
}

async function introduce(form: Locator): Promise<void> {
    await form.getByLabel('Naam').fill('Verzonnen Gast');
    await form.getByLabel('E-mailadres').fill('gast@example.test');
}

async function send(form: Locator): Promise<void> {
    await form
        .getByRole('button', { name: 'Beoordeling versturen' })
        .press('Enter');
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

function endsAt(text: Locator): Promise<'left' | 'right'> {
    return text.evaluate((element) => {
        const texts = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
        const written = texts.lastChild();
        if (!(written instanceof Text)) {
            throw new TypeError('The review has no text');
        }
        const leftOf = (place: number): number => {
            const letter = new Range();
            letter.setStart(written, place);
            letter.setEnd(written, place + 1);
            return letter.getBoundingClientRect().left;
        };
        const last = written.length - 1;
        return leftOf(last) > leftOf(last - 1) ? 'right' : 'left';
    });
}

test('a visitor sends a review that waits for approval', async ({
    own,
    ownerPage,
    page,
}) => {
    const text = ownText();
    const form = await openForm(page, dishPage(own.plain));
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
    own,
    page,
}) => {
    const form = await openForm(page, dishPage(own.plain));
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

test('the stars can be chosen with the keys only', async ({ own, page }) => {
    const form = await openForm(page, dishPage(own.plain));
    await form.getByRole('radio', { name: '1 ster' }).focus();
    await page.keyboard.press('Space');
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('ArrowRight');
    await expect(form.getByRole('radio', { name: '3 sterren' })).toBeChecked();
});

test('a filled hidden field looks sent but reaches nobody', async ({
    own,
    ownerPage,
    page,
}) => {
    const text = ownText();
    const form = await openForm(page, dishPage(own.plain));
    await choose(form, text);
    await introduce(form);
    await form.locator('#review-trap').evaluate((field) => {
        (field as HTMLInputElement).value = 'verzonnen';
    });
    await send(form);
    await expect(page.getByText(THANKS)).toBeVisible();
    expect(await findWaiting(ownerPage, text)).toBeUndefined();
});

test('the sixth review within an hour is refused', async ({ own, page }) => {
    test.slow();
    for (let turn = 0; turn <= PER_HOUR; turn += 1) {
        const form = await openForm(page, dishPage(own.plain));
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
    own,
    ownerPage,
    page,
    store,
}, { project }) => {
    test.skip(
        project.name !== ONE_PROJECT,
        'An approved review counts for the whole shop.',
    );
    test.setTimeout(3 * LONGEST_CACHE_MS);
    const text = ownText();
    const email = await new AccountPage(page, messages).makeAccount(
        MessageKind.SignInLinkNew,
    );
    const { orderId } = await store.order(WayToPay.Cash, {
        details: { email },
        dishAddresses: [own.plain.address],
    });
    await handOver(ownerPage, orderId);
    await addEarlierOrders(page);
    const form = await openForm(page, dishPage(own.plain));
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
            await expect(
                page.getByRole('link', { name: /beoordeling/ }).first(),
            ).toHaveAttribute('href', '#reviews', { timeout: LOOK_AGAIN_MS });
        }).toPass({ timeout: LONGEST_CACHE_MS });
        await expect(review).toContainText('Geverifieerde koper');
        await expect(
            review.getByRole('img', { name: '4 van 5 sterren' }),
        ).toBeVisible();
    } finally {
        await decide(ownerPage, id, ReviewState.Approved, ReviewState.Refused);
    }
});

test('the key of a review link leaves the address', async ({ own, page }) => {
    await page.goto(`${dishPage(own.plain)}?code=verzonnen-sleutel`);
    await expect(page).toHaveURL(dishPage(own.plain));
});

test('a review keeps its own direction on every page', async ({
    own,
    ownerPage,
    page,
}, { project }) => {
    test.skip(
        project.name !== ONE_PROJECT,
        'An approved review counts for the whole shop.',
    );
    test.setTimeout(3 * LONGEST_CACHE_MS);
    const key = crypto.randomUUID().slice(0, 8);
    const written = [
        { end: 'right', text: `${ownText()} is lekker.` },
        { end: 'left', text: `طعام ${key} لذيذ.` },
    ] as const;
    const approved: string[] = [];
    try {
        for (const { text } of written) {
            const form = await openForm(page, dishPage(own.plain));
            await choose(form, text);
            await introduce(form);
            await send(form);
            await expect(page.getByText(THANKS)).toBeVisible();
            const id = (await findWaiting(ownerPage, text))?.id ?? '';
            await decide(
                ownerPage,
                id,
                ReviewState.Waiting,
                ReviewState.Approved,
            );
            approved.push(id);
        }
        for (const locale of [Locale.Dutch, Locale.Arabic]) {
            for (const { end, text } of written) {
                const review = page
                    .locator('#reviews')
                    .getByText(text, { exact: true });
                await expect(async () => {
                    await openIn(page, locale, dishPage(own.plain));
                    await expect(review).toBeVisible({
                        timeout: LOOK_AGAIN_MS,
                    });
                }).toPass({ timeout: LONGEST_CACHE_MS });
                expect(await endsAt(review), `${locale}: ${text}`).toBe(end);
            }
        }
    } finally {
        for (const id of approved) {
            await decide(
                ownerPage,
                id,
                ReviewState.Approved,
                ReviewState.Refused,
            );
        }
    }
});
