import { randomUUID } from 'node:crypto';

import { type APIRequestContext, mergeTests } from '@playwright/test';
import { z } from 'zod';

import { ownName, test as contentTest } from '../content/content-test.ts';
import { expect } from '../fixtures/shop.ts';
import { dishOf, shopIdOf } from '../menu/shop-data.ts';
import { refusalOf } from '../pages/content.ts';
import { test as dishTest } from '../search/own-dishes.ts';
import {
    expectOneStep,
    LONGEST_FOLLOWING,
    ONE_PROJECT,
    onSite,
    openOnce,
} from './look.ts';

const Category = z.object({ product_category: z.object({ id: z.string() }) });
const SavedTerm = z.object({ termId: z.string() });
const ReadTerm = z.object({ state: z.string() });
const SavedPackage = z.object({ productId: z.string() });
const ReadPackage = z.object({ version: z.string().nullable() });

const test = mergeTests(contentTest, dishTest);

const TEXT = {
    root: {
        children: [
            {
                children: [{ text: 'Verzonnen.', type: 'text', version: 1 }],
                direction: null,
                format: '',
                indent: 0,
                type: 'paragraph',
                version: 1,
            },
        ],
        direction: null,
        format: '',
        indent: 0,
        type: 'root',
        version: 1,
    },
} as const;

function ownAddress(): string {
    return `verzonnen-${randomUUID()}`;
}

function untilItMoves(
    request: APIRequestContext,
    from: string,
    to: string,
): Promise<void> {
    return expect(() => expectOneStep(request, from, to)).toPass(
        LONGEST_FOLLOWING,
    );
}

function untilStatus(
    request: APIRequestContext,
    address: string,
    status: number,
): Promise<void> {
    return expect
        .poll(
            async () => (await openOnce(request, onSite(address))).status,
            LONGEST_FOLLOWING,
        )
        .toBe(status);
}

test.beforeEach(({}, { project }) => {
    test.skip(
        project.name !== ONE_PROJECT,
        'The changes count for the whole shop, so one browser makes them.',
    );
    test.setTimeout(5 * LONGEST_FOLLOWING.timeout);
});

for (const { collection, folder, more } of [
    { collection: 'pages', folder: '/', more: {} },
    {
        collection: 'articles',
        folder: '/kennisbank/',
        more: { date: '2027-01-02T09:00:00.000Z', text: TEXT },
    },
] as const) {
    test(`${collection}: two renames give one step to the newest address`, async ({
        content,
        request,
    }) => {
        const [first, second, third] = [
            ownAddress(),
            ownAddress(),
            ownAddress(),
        ];
        const { id } = await content.make(collection, {
            _status: 'published',
            ...more,
            address: first,
            title: ownName('Hernoemd'),
        });
        await untilStatus(request, `${folder}${first}/`, 200);
        await content.change(collection, id, { address: second });
        await untilItMoves(
            request,
            `${folder}${first}/`,
            `${folder}${second}/`,
        );
        await content.change(collection, id, { address: third });
        for (const old of [first, second]) {
            await untilItMoves(
                request,
                `${folder}${old}/`,
                `${folder}${third}/`,
            );
        }
    });
}

test('a dish takes its old address along', async ({ ownDishes, request }) => {
    const next = ownAddress();
    const { address, id } = await ownDishes.make({ name: ownName('Gerecht') });
    await untilStatus(request, `/product/${address}/`, 200);
    await ownDishes.change(id, { handle: next });
    await untilItMoves(request, `/product/${address}/`, `/product/${next}/`);
});

test('a package takes its old address along', async ({
    ownerPage,
    request,
}) => {
    const owner = ownerPage.request;
    const [before, after] = [ownAddress(), ownAddress()];
    const made = await owner.post('/admin/shop/packages', {
        data: {
            handle: before,
            items: [
                {
                    amount: 1,
                    product_id: await shopIdOf(
                        ownerPage,
                        dishOf('burger-tractor'),
                    ),
                },
            ],
            title: ownName('Pakket'),
        },
    });
    expect(made.status(), await made.text()).toBe(200);
    const { productId } = SavedPackage.parse(await made.json());
    const path = `/admin/shop/packages/${productId}`;
    const change = async (data: object) => {
        const { version } = ReadPackage.parse(
            await (await owner.get(path)).json(),
        );
        const answer = await owner.post(path, {
            data: { change: data, version },
        });
        expect(answer.status(), await answer.text()).toBe(200);
    };
    try {
        await change({ status: 'published' });
        await untilStatus(request, `/pakketten/${before}/`, 200);
        await change({ handle: after });
        await untilItMoves(
            request,
            `/pakketten/${before}/`,
            `/pakketten/${after}/`,
        );
    } finally {
        await owner.delete(`/admin/products/${productId}`);
    }
});

test('a category takes its old address along', async ({
    ownerPage,
    request,
}) => {
    const owner = ownerPage.request;
    const [before, after] = [ownAddress(), ownAddress()];
    const made = await owner.post('/admin/product-categories', {
        data: { handle: before, is_active: true, name: ownName('Categorie') },
    });
    expect(made.status(), await made.text()).toBe(200);
    const { id } = Category.parse(await made.json()).product_category;
    const path = `/admin/product-categories/${id}`;
    try {
        await untilStatus(request, `/product-category/${before}/`, 200);
        const saved = await owner.post(path, { data: { handle: after } });
        expect(saved.status(), await saved.text()).toBe(200);
        await untilItMoves(
            request,
            `/product-category/${before}/`,
            `/product-category/${after}/`,
        );
    } finally {
        await owner.delete(path);
    }
});

test('an ingredient takes its old address along', async ({
    ownerPage,
    request,
}) => {
    const owner = ownerPage.request;
    const [before, after] = [ownAddress(), ownAddress()];
    const term = {
        address: before,
        description: null,
        drawing: null,
        name: ownName('Ingrediënt'),
    };
    const made = await owner.post('/admin/shop/terms', {
        data: { ...term, kind: 'ingredient' },
    });
    expect(made.status(), await made.text()).toBe(200);
    const { termId } = SavedTerm.parse(await made.json());
    const path = `/admin/shop/terms/${termId}`;
    try {
        await untilStatus(request, `/ingredient/${before}/`, 200);
        const { state } = ReadTerm.parse(await (await owner.get(path)).json());
        const saved = await owner.post(path, {
            data: { state, term: { ...term, address: after } },
        });
        expect(saved.status(), await saved.text()).toBe(200);
        await untilItMoves(
            request,
            `/ingredient/${before}/`,
            `/ingredient/${after}/`,
        );
    } finally {
        await owner.delete(path);
    }
});

test('a new page on an old address wins, and the redirect is off', async ({
    content,
    request,
}) => {
    const old = ownAddress();
    const { id } = await content.make('redirects', {
        from: `/${old}/`,
        to: { type: 'custom', url: '/winkel/' },
    });
    await untilItMoves(request, `/${old}/`, '/winkel/');
    await content.make('pages', {
        _status: 'published',
        address: old,
        title: ownName('Nieuw op een oud adres'),
    });
    await untilStatus(request, `/${old}/`, 200);
    expect(await content.find('redirects', 'id', `${id}`)).toMatchObject({
        on: false,
    });
});

test('a redirect to a page that is not live gives the error page', async ({
    content,
    request,
}) => {
    const old = ownAddress();
    const { id } = await content.make('pages', {
        _status: 'published',
        title: ownName('Straks weg'),
    });
    await content.make('redirects', {
        from: `/${old}/`,
        to: {
            reference: { relationTo: 'pages', value: id },
            type: 'reference',
        },
    });
    await untilStatus(request, `/${old}/`, 308);
    await content.change('pages', id, { _status: 'draft' });
    await untilStatus(request, `/${old}/`, 404);
});

test('a redirect that comes back to itself is refused', async ({
    content,
}) => {
    const [one, other] = [ownAddress(), ownAddress()];
    await content.make('redirects', {
        from: `/${one}/`,
        to: { type: 'custom', url: `/${other}/` },
    });
    for (const from of [one, other]) {
        const answer = await content.ask('POST', '/redirects', {
            from: `/${from}/`,
            to: { type: 'custom', url: `/${one}/` },
        });
        expect(answer.status(), from).toBe(400);
        expect(await refusalOf(answer)).not.toBe('');
    }
});
