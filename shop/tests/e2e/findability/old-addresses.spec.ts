import { expect, test } from '../fixtures/shop.ts';
import { categoryOf } from '../menu/catalogue-steps.ts';
import addresses from './addresses.json' with { type: 'json' };
import { expectOneStep, ONE_PROJECT, onSite, openOnce } from './look.ts';

const PIZZAS = `/product-category/${categoryOf('pizzas').address}/`;
const MOVED_SHOP = process.env.MOVED_SHOP_ADDRESS;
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
    test.skip(
        MOVED_SHOP === undefined,
        'The list names real pages. Give MOVED_SHOP_ADDRESS, the shop with the moved data of a rehearsal.',
    );
    test.setTimeout(10 * 60_000);
    const { origin } = new URL(MOVED_SHOP ?? '');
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
    expect(
        await openOnce(request, `${origin}//afhalen//`),
        'the server in front takes double slashes out',
    ).toEqual({ goesTo: '/producten/', status: 308 });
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
    ['/oude-winkel/', '/winkel/'],
    ['/oude-winkel', '/winkel/'],
    ['/Oude-Winkel', '/winkel/'],
    ['/oude%2Dwinkel/', '/winkel/'],
    ['/oude-pizzas', PIZZAS],
    [
        '/oude-pizzas/?utm_source=qr&utm_medium=tas',
        `${PIZZAS}?utm_source=qr&utm_medium=tas`,
    ],
    ['/winkel', '/winkel/'],
    ['/category/nieuws/', '/kennisbank/'],
    ['/tag/eten/', '/kennisbank/'],
    ['/2025/03/', '/kennisbank/'],
    ['/kennisbank-onderwerp/koken/', '/kennisbank/?_kb_category=koken'],
    ['/product-category/uncategorized/', '/producten/'],
    [`/product-category/eten/${categoryOf('pizzas').address}/`, PIZZAS],
    ['/producten/page/2/', '/producten/?_paged=2'],
    ['/contact/page/2/', '/contact/'],
    ['/pakketten/feed/', '/feed/'],
    ['/page-sitemap.xml', '/sitemap.xml'],
] as const) {
    test(`${from} goes to ${to} in one step`, async ({ request }) => {
        await expectOneStep(request, from, to);
    });
}

test('a redirect that is off does nothing', async ({ request }) => {
    expect(await openOnce(request, onSite('/actie/'))).toEqual({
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
