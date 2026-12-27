import { randomUUID } from 'node:crypto';

import { type APIRequestContext, mergeTests } from '@playwright/test';
import { z } from 'zod';

import { ownName, test as contentTest } from '../content/content-test.ts';
import { expect } from '../fixtures/shop.ts';
import { test as dishTest } from '../search/own-dishes.ts';
import { LONGEST_FOLLOWING, ONE_PROJECT, onSite, openOnce } from './look.ts';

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

async function untilOnlyNew(
    request: APIRequestContext,
    before: string,
    after: string,
): Promise<void> {
    await untilStatus(request, after, 200);
    await untilStatus(request, before, 404);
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
    test(`${collection}: after a rename only the new address opens`, async ({
        content,
        request,
    }) => {
        const [before, after] = [ownAddress(), ownAddress()];
        const { id } = await content.make(collection, {
            _status: 'published',
            ...more,
            address: before,
            title: ownName('Hernoemd'),
        });
        await untilStatus(request, `${folder}${before}/`, 200);
        await content.change(collection, id, { address: after });
        await untilOnlyNew(
            request,
            `${folder}${before}/`,
            `${folder}${after}/`,
        );
    });
}

test('a dish opens only at its new address', async ({ ownDishes, request }) => {
    const next = ownAddress();
    const { address, id } = await ownDishes.make({ name: ownName('Gerecht') });
    await untilStatus(request, `/gerecht/${address}/`, 200);
    await ownDishes.change(id, { handle: next });
    await untilOnlyNew(request, `/gerecht/${address}/`, `/gerecht/${next}/`);
});

test('a package opens only at its new address', async ({
    menu,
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
                    product_id: (await menu.dish()).id,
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
        await untilOnlyNew(
            request,
            `/pakketten/${before}/`,
            `/pakketten/${after}/`,
        );
    } finally {
        await owner.delete(`/admin/products/${productId}`);
    }
});

test('a category opens only at its new address', async ({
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
        await untilStatus(request, `/categorie/${before}/`, 200);
        const saved = await owner.post(path, { data: { handle: after } });
        expect(saved.status(), await saved.text()).toBe(200);
        await untilOnlyNew(
            request,
            `/categorie/${before}/`,
            `/categorie/${after}/`,
        );
    } finally {
        await owner.delete(path);
    }
});

test('an ingredient opens only at its new address', async ({
    ownerPage,
    request,
}) => {
    const owner = ownerPage.request;
    const [before, after] = [ownAddress(), ownAddress()];
    const term = {
        address: before,
        description: null,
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
        await untilOnlyNew(
            request,
            `/ingredient/${before}/`,
            `/ingredient/${after}/`,
        );
    } finally {
        await owner.delete(path);
    }
});
