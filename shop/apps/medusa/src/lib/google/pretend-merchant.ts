import * as z from 'zod';

import { withRedis } from '../redis.ts';

const MERCHANT_HOST = 'merchantapi.googleapis.com';
const SOURCES = '/dataSources';
const INSERT = '/productInputs:insert';
const INPUTS = '/productInputs/';
const PRODUCTS = '/products';
const NAME_BORDER = '~';
const SOURCE_ID = '1';

export const PRETEND_PRODUCTS = 'pretend-google:products';

const Product = z.looseObject({ offerId: z.string() });

async function keepProduct(request: Request): Promise<object> {
    const product = Product.parse(await request.json());
    await withRedis((redis) =>
        redis.hset(PRETEND_PRODUCTS, {
            [product.offerId]: JSON.stringify(product),
        }),
    );
    return product;
}

async function dropProduct(path: string): Promise<object> {
    const name = decodeURIComponent(path.split(INPUTS).at(-1) ?? '');
    const offerId = name.split(NAME_BORDER).at(-1) ?? '';
    await withRedis((redis) => redis.hdel(PRETEND_PRODUCTS, offerId));
    return {};
}

async function listProducts(): Promise<object> {
    const kept = await withRedis((redis) => redis.hvals(PRETEND_PRODUCTS));
    return {
        products: kept.map((text) => ({
            ...Product.parse(JSON.parse(text)),
            productStatus: { itemLevelIssues: [] },
        })),
    };
}

export async function answerMerchant(
    request: Request,
): Promise<object | null> {
    const { hostname, pathname } = new URL(request.url);
    if (hostname !== MERCHANT_HOST) {
        return null;
    }
    if (pathname.endsWith(SOURCES)) {
        return request.method === 'POST'
            ? { dataSourceId: SOURCE_ID }
            : { dataSources: [] };
    }
    if (pathname.endsWith(INSERT)) {
        return keepProduct(request);
    }
    if (pathname.includes(INPUTS)) {
        return dropProduct(pathname);
    }
    return pathname.endsWith(PRODUCTS) ? listProducts() : null;
}
