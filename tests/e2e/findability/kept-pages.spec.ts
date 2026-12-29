import { ItemsNow } from '@minomarkt/shared/shapes/catalogue';
import { Locale } from '@minomarkt/shared/values/locale';
import { PageLink } from '@minomarkt/web/src/content/utilities/page-link-list';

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
    expect(await withAd.text()).not.toContain(AD);

    await request.get(address, { headers: OPENING });
    const kept = await request.get(address, { headers: OPENING });
    expect(kept.headers()['x-nextjs-cache']).toMatch(FROM_MEMORY);
    expect(kept.headers()['x-nextjs-postponed']).toBeUndefined();
    expect(await kept.text()).not.toContain(AD);
});

test('the menu is one kept page for every filter and every ad', async ({
    pages,
    request,
}) => {
    const { address: path } = await pages.chosen(PageLink.Menu);
    const address = onSite(path);
    await request.get(address, { headers: OPENING });
    const plain = await request.get(address, { headers: OPENING });
    const filtered = await request.get(`${address}?label=pittig&gclid=${AD}`, {
        headers: OPENING,
    });
    expect(filtered.headers()['x-nextjs-cache']).toMatch(FROM_MEMORY);
    expect(await filtered.text()).toBe(await plain.text());
});

test('a list is kept for every page number, with its own head', async ({
    pages,
    request,
}) => {
    const { address: path } = await pages.chosen(PageLink.Order);
    const asked = `${onSite(path)}?pagina=2`;
    await request.get(asked, { headers: OPENING });
    const second = await request.get(asked, { headers: OPENING });
    expect(second.headers()['x-nextjs-cache']).toMatch(FROM_MEMORY);
    const html = await second.text();
    expect(html).toContain(`href="${asked}"`);
    const first = await request.get(`${onSite(path)}?gclid=${AD}`, {
        headers: OPENING,
    });
    expect(first.headers()['x-nextjs-cache']).toMatch(FROM_MEMORY);
    expect(await first.text()).not.toContain(AD);
    const word = await request.get(`${onSite(path)}?zoek=${AD}`, {
        headers: OPENING,
    });
    expect(word.headers()['cache-control']).toContain('no-store');
});

test('a page number that does not exist goes to the last one, with its ad', async ({
    pages,
    request,
}) => {
    const { address: path } = await pages.chosen(PageLink.Order);
    for (const visit of ['first', 'second']) {
        const answer = await request.get(
            `${onSite(path)}?pagina=999&gclid=${AD}`,
            { headers: OPENING, maxRedirects: 0 },
        );
        expect(answer.status(), visit).toBe(307);
        expect(answer.headers().location, visit).toContain(`gclid=${AD}`);
    }
});

test('a page inside cannot be asked from outside', async ({ request }) => {
    const answer = await request.get(
        onSite('/~list/pagina%3D2/~order/producten/'),
        {
            headers: OPENING,
        },
    );
    expect(answer.status()).toBe(404);
});

test('an open dish shows the price of now, and keeps its own without one', async ({
    menu,
    page,
}) => {
    const address = onSite(dishPage(await menu.dish()));
    const price = page.locator('main [aria-live="polite"]').first();
    await page.route('**/api/menu/now**', (route) =>
        route.fulfill({ status: 503 }),
    );
    await page.goto(address);
    const kept = await price.innerText();
    await page.unroute('**/api/menu/now**');
    await page.route('**/api/menu/now?ids=**', async (route) => {
        const answer = await route.fetch();
        const now = ItemsNow.parse(await answer.json());
        await route.fulfill({
            json: {
                ...now,
                dishes: now.dishes.map((dish) => ({
                    ...dish,
                    offer: null,
                    priceCents: 98_700,
                })),
            },
        });
    });
    await page.goto(address);
    await expect(price).toContainText('987');
    expect(kept).not.toContain('987');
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
