import type { Page } from '@playwright/test';
import { z } from 'zod';

import { expect, test } from '../fixtures/shop.ts';

const REVIEWED_DISH = 'aardappel-duinpad';
const OFFERED_DISH = 'taart-honingraat';
const OFFER_EUROS = 1.23;
const ONE_PROJECT = 'computer chromium';
const LONGEST_CACHE_MS = 75_000;
const LOOK_AGAIN_MS = 5000;

const Products = z.object({
    products: z
        .array(z.object({ variants: z.array(z.object({ id: z.string() })) }))
        .length(1),
});
const PriceList = z.object({ price_list: z.object({ id: z.string() }) });

async function variantsOf(owner: Page, handle: string): Promise<string[]> {
    const answer = await owner.request.get('/admin/products', {
        params: { fields: 'id,variants.id', handle },
    });
    return Products.parse(await answer.json()).products.flatMap(
        ({ variants }) => variants.map(({ id }) => id),
    );
}

async function startOffer(owner: Page, handle: string): Promise<string> {
    const [variantId] = await variantsOf(owner, handle);
    const answer = await owner.request.post('/admin/price-lists', {
        data: {
            description: 'Verzonnen aanbieding van een test',
            prices: [
                {
                    amount: OFFER_EUROS,
                    currency_code: 'eur',
                    variant_id: variantId,
                },
            ],
            status: 'active',
            title: 'Eerlijke prijs',
            type: 'sale',
        },
    });
    expect(answer.ok()).toBe(true);
    return PriceList.parse(await answer.json()).price_list.id;
}

test('the dish page explains how reviews are checked', async ({ page }) => {
    await page.goto(`/product/${REVIEWED_DISH}/`);
    const reviews = page.getByRole('region', { name: 'Beoordelingen' });
    for (const sentence of [
        'Iedereen kan een beoordeling schrijven.',
        'We lezen elke beoordeling voordat deze online komt.',
        'Bij andere beoordelingen is dat niet gecontroleerd.',
        'De score is het gemiddelde van alle goedgekeurde beoordelingen met sterren.',
    ]) {
        await expect(reviews).toContainText(sentence);
    }
});

test('an offer without 30 days of history shows no old price', async ({
    ownerPage,
    page,
}, { project }) => {
    test.skip(
        project.name !== ONE_PROJECT,
        'An offer counts for the whole shop, so one browser makes it.',
    );
    test.setTimeout(2 * LONGEST_CACHE_MS);
    const offerId = await startOffer(ownerPage, OFFERED_DISH);
    try {
        await expect(async () => {
            await page.goto(`/product/${OFFERED_DISH}/`);
            await expect(
                page.getByRole('main').getByText('€ 1,23').first(),
            ).toBeVisible({ timeout: LOOK_AGAIN_MS });
        }).toPass({ timeout: LONGEST_CACHE_MS });
        await expect(
            page.getByRole('main').getByText('Oorspronkelijke prijs'),
        ).toHaveCount(0);
    } finally {
        const ended = await ownerPage.request.delete(
            `/admin/price-lists/${offerId}`,
        );
        expect(ended.ok()).toBe(true);
    }
});
