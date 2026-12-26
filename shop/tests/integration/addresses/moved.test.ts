import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { text } from 'node:stream/consumers';

import type { SubscriberArgs } from '@medusajs/framework';
import { Modules, ProductStatus } from '@medusajs/framework/utils';
import {
    updateProductCategoriesWorkflow,
    updateProductsWorkflow,
    updateProductTagsWorkflow,
} from '@medusajs/medusa/core-flows';
import { MovedAddress } from '@minomarkt/shared/shapes/moved-address';
import {
    afterAll,
    beforeAll,
    beforeEach,
    describe,
    expect,
    it,
    vi,
} from 'vitest';

import listener from '../../../apps/medusa/src/subscribers/addresses/moved.ts';
import { reportEveryMove } from '../../../apps/medusa/src/workflows/addresses/report-moved.ts';
import { changeCategoryMetadata } from '../../../apps/medusa/src/workflows/catalogue/category-metadata.ts';
import {
    dishesOf,
    makeCategory,
    makeProduct,
    makeTerm,
} from '../catalogue/catalogue.ts';
import { LOCALHOST } from '../places.ts';
import { type StartedShop, startShop } from '../start.ts';

const LONGEST_WAIT = { interval: 250, timeout: 60_000 };

let shop: StartedShop;
let status = 204;
const told: MovedAddress[] = [];

const site = createServer((request, response) => {
    void text(request).then((body) => {
        if (request.url === '/internal/moved' && status === 204) {
            told.push(MovedAddress.parse(JSON.parse(body)));
        }
        response.writeHead(
            request.url === '/internal/moved' ? status : 204,
        );
        response.end();
    });
});

function toldAbout(id: string): string[][] {
    return told
        .filter((moved) => moved.id === id)
        .map(({ newPath, oldPath }) => [oldPath, newPath]);
}

function hear(name: string, data: object): Promise<void> {
    return listener({
        container: shop.scope,
        event: { data, name },
        pluginOptions: {},
    } as unknown as SubscriberArgs);
}

async function handleOf(categoryId: string): Promise<string> {
    const { handle } = await shop.scope
        .resolve(Modules.PRODUCT)
        .retrieveProductCategory(categoryId);
    return handle;
}

async function knownCategory() {
    const id = await makeCategory(shop.scope);
    await hear('product-category.created', { id });
    return { handle: await handleOf(id), id };
}

function moveSilently(categoryId: string, handle: string) {
    return shop.scope
        .resolve(Modules.PRODUCT)
        .updateProductCategories(categoryId, { handle });
}

beforeAll(async () => {
    site.listen(0, LOCALHOST);
    await once(site, 'listening');
    const { port } = site.address() as AddressInfo;
    shop = await startShop({
        settings: { SITE_URL: `http://${LOCALHOST}:${port}` },
    });
});

afterAll(async () => {
    await shop?.stop();
    site.close();
});

beforeEach(() => {
    status = 204;
    told.length = 0;
});

describe('a renamed thing', () => {
    it('tells the site by itself, also the second time', async () => {
        const { handle, id } = await knownCategory();
        const [second, third] = [randomUUID(), randomUUID()];
        await changeCategoryMetadata(shop.scope, id, { kind: 'pizza' });
        const rename = (to: string) =>
            updateProductCategoriesWorkflow(shop.scope).run({
                input: { selector: { id }, update: { handle: to } },
            });
        await rename(second);
        await vi.waitFor(() => {
            expect(toldAbout(id)).toContainEqual([
                `/product-category/${handle}/`,
                `/product-category/${second}/`,
            ]);
        }, LONGEST_WAIT);
        await vi.waitFor(async () => {
            const { metadata } = await shop.scope
                .resolve(Modules.PRODUCT)
                .retrieveProductCategory(id);
            expect(metadata).toEqual({
                kind: 'pizza',
                reported_address: second,
            });
        }, LONGEST_WAIT);
        await rename(third);
        await vi.waitFor(() => {
            expect(toldAbout(id)).toContainEqual([
                `/product-category/${second}/`,
                `/product-category/${third}/`,
            ]);
        }, LONGEST_WAIT);
    });

    it('is told once for each address', async () => {
        const { handle, id } = await knownCategory();
        const next = randomUUID();
        await moveSilently(id, next);
        await hear('product-category.updated', { id });
        await hear('product-category.updated', { id });
        expect(toldAbout(id)).toEqual([
            [`/product-category/${handle}/`, `/product-category/${next}/`],
        ]);
    });

    it('can be a dish, but not one that was never live', async () => {
        const live = await makeProduct(shop.scope, 9, {
            status: ProductStatus.PUBLISHED,
        });
        const draft = await makeProduct(shop.scope, 9, {
            status: ProductStatus.DRAFT,
        });
        const products = shop.scope.resolve(Modules.PRODUCT);
        const { handle } = await products.retrieveProduct(live.productId);
        for (const { productId } of [live, draft]) {
            await hear('product.created', { id: productId });
            await products.updateProducts(productId, {
                handle: `verzonnen-${randomUUID()}`,
            });
            await hear('product.updated', { id: productId });
        }
        expect(toldAbout(draft.productId)).toEqual([]);
        expect(new Set(toldAbout(live.productId).map(String)).size).toBe(1);
        expect(told[0]).toMatchObject({
            kind: 'dish',
            oldPath: `/product/${handle}/`,
        });
    });

    it('keeps the last live address of a dish that is off for a while', async () => {
        const { productId } = await makeProduct(shop.scope, 9, {
            status: ProductStatus.PUBLISHED,
        });
        const { handle } = await shop.scope
            .resolve(Modules.PRODUCT)
            .retrieveProduct(productId);
        await hear('product.created', { id: productId });
        const next = `verzonnen-${randomUUID()}`;
        for (const update of [
            { handle: next, status: ProductStatus.DRAFT },
            { status: ProductStatus.PUBLISHED },
        ]) {
            await updateProductsWorkflow(shop.scope).run({
                input: { selector: { id: productId }, update },
            });
            await hear('product.updated', { id: productId });
        }
        expect(toldAbout(productId)).toContainEqual([
            `/product/${handle}/`,
            `/product/${next}/`,
        ]);
    });

    it('can be a tag, by its name', async () => {
        const products = shop.scope.resolve(Modules.PRODUCT);
        const name = randomUUID();
        const tag = await products.createProductTags({ value: `Erg ${name}` });
        await hear('product-tag.created', { id: tag.id });
        await updateProductTagsWorkflow(shop.scope).run({
            input: {
                selector: { id: tag.id },
                update: { value: `Heel ${name}` },
            },
        });
        await hear('product-tag.updated', { id: tag.id });
        expect(toldAbout(tag.id)).toContainEqual([
            `/product-tag/erg-${name}/`,
            `/product-tag/heel-${name}/`,
        ]);
    });
});

describe('a term', () => {
    async function knownTerm() {
        const id = await makeTerm(shop.scope);
        const { address } = await dishesOf(shop.scope).retrieveDishTerm(id);
        return { address, id };
    }

    function moved(id: string, oldAddress: string, newAddress: string) {
        return hear('shop.address.changed', {
            id,
            kind: 'allergen',
            newAddress,
            oldAddress,
        });
    }

    it('tells its new address', async () => {
        const { address, id } = await knownTerm();
        const next = randomUUID();
        await dishesOf(shop.scope).updateDishTerms({ address: next, id });
        await moved(id, address, next);
        expect(toldAbout(id)).toEqual([
            [`/allergen/${address}/`, `/allergen/${next}/`],
        ]);
        const { reported_address } = await dishesOf(
            shop.scope,
        ).retrieveDishTerm(id);
        expect(reported_address).toBe(next);
    });

    it('takes over the address of a term that was joined', async () => {
        const kept = await knownTerm();
        const gone = randomUUID();
        await moved(kept.id, gone, kept.address);
        expect(toldAbout(kept.id)).toEqual([
            [`/allergen/${gone}/`, `/allergen/${kept.address}/`],
        ]);
    });
});

describe('the job that looks after it', () => {
    it('tells what the site did not hear', async () => {
        const { handle, id } = await knownCategory();
        const next = randomUUID();
        await moveSilently(id, next);
        status = 503;
        await expect(
            hear('product-category.updated', { id }),
        ).rejects.toThrow('1 new addresses');
        await expect(reportEveryMove(shop.scope)).rejects.toThrow(
            'did not hear',
        );
        status = 204;
        await reportEveryMove(shop.scope);
        expect(toldAbout(id)).toEqual([
            [`/product-category/${handle}/`, `/product-category/${next}/`],
        ]);
    });

    it('finds a rename without an event, and tells it once', async () => {
        const { id } = await knownCategory();
        await moveSilently(id, randomUUID());
        await reportEveryMove(shop.scope);
        await reportEveryMove(shop.scope);
        expect(toldAbout(id)).toHaveLength(1);
    });
});
