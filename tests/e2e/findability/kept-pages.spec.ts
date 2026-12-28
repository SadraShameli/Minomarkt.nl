import { Locale } from '@minomarkt/shared/values/locale';

import { expect, test } from '../fixtures/shop.ts';
import { pageIn } from '../languages/in-language.ts';
import { dishPage } from '../menu/shop-data.ts';
import { ONE_PROJECT, onSite } from './look.ts';

const OPENING = { accept: 'text/html' } as const;
const BY_SCRIPT = { accept: '*/*', 'sec-fetch-dest': 'empty' } as const;
const FROM_MEMORY = /^(?:HIT|STALE)$/;
const AD = 'invented-ad-of-one-visitor';

test.beforeEach(({}, { project }) => {
    test.skip(
        project.name !== ONE_PROJECT,
        'The memory of the site is the same for every browser.',
    );
});

test('a dish is kept whole, without a word of the visitor before', async ({
    menu,
    request,
}) => {
    const address = onSite(dishPage(await menu.dish()));
    const withAd = await request.get(`${address}?gclid=${AD}`, {
        headers: OPENING,
    });
    expect(withAd.status()).toBe(200);
    expect(withAd.headers()['x-nextjs-cache']).toBeUndefined();

    await request.get(address, { headers: OPENING });
    const kept = await request.get(address, { headers: OPENING });
    expect(kept.headers()['x-nextjs-cache']).toMatch(FROM_MEMORY);
    expect(kept.headers()['x-nextjs-postponed']).toBeUndefined();
    expect(await kept.text()).not.toContain(AD);
});

test('the page of an unknown address holds only its own address', async ({
    request,
}) => {
    await request.get(onSite(`/bestaat-echt-niet/?gclid=${AD}`), {
        headers: OPENING,
    });
    await request.get(onSite(`/contact/?gclid=${AD}`), { headers: BY_SCRIPT });
    for (const address of ['/bestaat-ook-niet/', '/contact/']) {
        const answer = await request.get(onSite(address), { headers: OPENING });
        const html = await answer.text();
        expect(html, address).not.toContain(AD);
        expect(html, address).not.toContain('bestaat-echt-niet');
    }
});

test('an unknown or foreign address is a 404 every time', async ({
    menu,
    request,
}) => {
    const all = await menu.read();
    const dish = dishPage(await menu.dish());
    for (const address of [
        '/gerecht/bestaat-echt-niet/',
        '/en/dish/bestaat-echt-niet/',
        '/bestaat-echt-niet/',
        `/en${dish}`,
    ]) {
        for (const visit of ['first', 'second']) {
            const answer = await request.get(onSite(address), {
                headers: OPENING,
                maxRedirects: 0,
            });
            expect(answer.status(), `${visit} ${address}`).toBe(404);
        }
    }
    const english = await request.get(
        onSite(pageIn(all, dish, Locale.English)),
        { headers: OPENING },
    );
    expect(english.status()).toBe(200);
});

test('a page made per visit still sends on with its status', async ({
    request,
}) => {
    const answer = await request.get(onSite('/account/opnieuw/'), {
        headers: OPENING,
        maxRedirects: 0,
    });
    expect(answer.status()).toBe(307);
    expect(answer.headers().location).toBe('/winkelmandje/');
});

test('a left dish leaves its bar, its marks and its fields behind', async ({
    menu,
    page,
}) => {
    await page.goto(onSite(dishPage(await menu.dish())));
    await expect(page.locator('[data-page-bar]')).toHaveCount(1);
    await page.locator('header a[href="/"]').first().click();
    await page.waitForURL(onSite('/'));
    await expect(page.locator('[data-page-bar]')).toHaveCount(0);
    await expect(page.locator('main')).toHaveCount(1);
    await page.goBack();
    await expect(page.locator('[data-page-bar]')).toHaveCount(1);
    await expect(page.locator('main:visible h1')).toHaveCount(1);
});
