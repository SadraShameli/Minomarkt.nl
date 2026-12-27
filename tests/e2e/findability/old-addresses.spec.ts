import { randomUUID } from 'node:crypto';

import { test } from '../content/content-test.ts';
import { readSetting } from '../fixtures/settings.ts';
import { expect } from '../fixtures/shop.ts';
import { OWN_ADDRESS } from '../fixtures/store.ts';
import { categoryPage } from '../menu/shop-data.ts';
import addresses from './addresses.json' with { type: 'json' };
import {
    expectOneStep,
    LONGEST_FOLLOWING,
    ONE_PROJECT,
    onSite,
    openOnce,
} from './look.ts';

const AT_ONCE = 5;

const STATUS: Readonly<Record<string, number>> = {
    gone: 404,
    moved: 308,
    page: 200,
};

test.beforeEach(({}, { project }) => {
    test.skip(
        project.name !== ONE_PROJECT,
        'An address gives every browser the same answer.',
    );
});

test('every old address of the list opens the right page', async ({
    request,
}) => {
    test.setTimeout(10 * 60_000);
    const { origin } = new URL(readSetting('SITE_ADDRESS'));
    const wrong: string[] = [];
    const waiting = [...addresses];
    async function work(): Promise<void> {
        for (let old = waiting.shift(); old; old = waiting.shift()) {
            const { address, answer, goesTo = null } = old;
            const step = await openOnce(request, `${origin}${address}`);
            if (step.status !== STATUS[answer] || step.goesTo !== goesTo) {
                wrong.push(`${address}: ${step.status} ${step.goesTo ?? ''}`);
            }
        }
    }
    await Promise.all(Array.from({ length: AT_ONCE }, work));
    expect(wrong).toEqual([]);
});

test('Next.js takes double slashes out when nothing in front does', async ({
    request,
}) => {
    expect(await openOnce(request, onSite('//oude-winkel//'))).toEqual({
        goesTo: '/oude-winkel/',
        status: 308,
    });
});

for (const [from, to] of [
    ['/winkel', '/winkel/'],
    ['/category/nieuws/', '/kennisbank/'],
    ['/tag/eten/', '/kennisbank/'],
    ['/2025/03/', '/kennisbank/'],
    ['/kennisbank-onderwerp/koken/', '/kennisbank/?_kb_category=koken'],
    ['/product-category/uncategorized/', '/producten/'],
    ['/producten/page/2/', '/producten/?_paged=2'],
    ['/contact/page/2/', '/contact/'],
    ['/pakketten/feed/', '/feed/'],
    ['/page-sitemap.xml', '/sitemap.xml'],
] as const) {
    test(`${from} goes to ${to} in one step`, async ({ request }) => {
        await expectOneStep(request, from, to);
    });
}

test('an old address goes to a category in one step, however it is written', async ({
    content,
    menu,
    request,
}) => {
    test.slow();
    const [category] = await menu.categories();
    if (category === undefined) {
        throw new Error('The menu has no category.');
    }
    const to = categoryPage(category);
    const old = `${OWN_ADDRESS}${randomUUID().slice(0, 8)}`;
    await content.make('redirects', {
        from: `/${old}/`,
        to: { type: 'custom', url: to },
    });
    await expect(() => expectOneStep(request, `/${old}/`, to)).toPass(
        LONGEST_FOLLOWING,
    );
    for (const [from, target] of [
        [`/${old}`, to],
        [`/${old.toUpperCase()}`, to],
        [`/${old.replace('-', '%2D')}/`, to],
        [
            `/${old}/?utm_source=qr&utm_medium=tas`,
            `${to}?utm_source=qr&utm_medium=tas`,
        ],
        [`/product-category/eten/${category.address}/`, to],
    ] as const) {
        await expectOneStep(request, from, target);
    }
});

test('a redirect that is off does nothing', async ({ content, request }) => {
    const old = `/${OWN_ADDRESS}${randomUUID().slice(0, 8)}/`;
    await content.make('redirects', {
        from: old,
        on: false,
        to: { type: 'custom', url: '/' },
    });
    expect(await openOnce(request, onSite(old))).toEqual({
        goesTo: null,
        status: 404,
    });
});

test('words of a campaign do not move a page', async ({ request }) => {
    for (const address of [
        '/?utm_source=google&utm_medium=organic&utm_campaign=proef',
        '/menu/?utm_source=google&utm_medium=organic&utm_campaign=proef',
        '/welkom/?utm_source=qr',
        '/producten/?add-to-cart=12',
    ]) {
        expect(await openOnce(request, onSite(address)), address).toEqual({
            goesTo: null,
            status: 200,
        });
    }
});
