import type { Page } from '@playwright/test';
import { z } from 'zod';

import { dishes } from '../../../infra/start-data/data/dishes.ts';
import { packages } from '../../../infra/start-data/data/packages.ts';

export const ONE_PROJECT = 'computer chromium';
export const LONGEST_CACHE_MS = 75_000;

const Products = z.object({
    products: z.array(z.object({ id: z.string() })).length(1),
});

function known<Item extends { readonly key: string }>(
    items: readonly Item[],
    key: Item['key'],
): Item {
    const item = items.find((one) => one.key === key);
    if (item === undefined) {
        throw new Error(`The invented data has no ${key}.`);
    }
    return item;
}

export function dishOf(key: (typeof dishes)[number]['key']) {
    return known(dishes, key);
}

export function packageOf(key: (typeof packages)[number]['key']) {
    return known(packages, key);
}

export function dishPage(key: (typeof dishes)[number]['key']): string {
    return `/product/${dishOf(key).address}/`;
}

export function packagePage(key: (typeof packages)[number]['key']): string {
    return `/pakketten/${packageOf(key).address}/`;
}

export async function shopIdOf(
    owner: Page,
    { address }: { readonly address: string },
): Promise<string> {
    const answer = await owner.request.get('/admin/products', {
        params: { fields: 'id', handle: address },
    });
    const [product] = Products.parse(await answer.json()).products;
    return product?.id ?? '';
}
