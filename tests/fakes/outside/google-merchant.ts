import * as z from 'zod';

import {
    PRETEND_PRODUCTS,
    PRETEND_REFUSALS,
    type UseRedis,
} from './google-names.ts';

const MERCHANT_HOST = 'merchantapi.googleapis.com';
const SOURCES = '/dataSources';
const INSERT = '/productInputs:insert';
const INPUTS = '/productInputs/';
const PRODUCTS = '/products';
const NAME_BORDER = '~';
const SOURCE_ID = '1';
const DISAPPROVED = 'DISAPPROVED';

const Product = z.looseObject({ offerId: z.string() });

async function keepProduct(
    request: Request,
    withRedis: UseRedis,
): Promise<object> {
    const product = Product.parse(await request.json());
    await withRedis((redis) =>
        redis.hset(PRETEND_PRODUCTS, {
            [product.offerId]: JSON.stringify(product),
        }),
    );
    return product;
}

async function dropProduct(
    path: string,
    withRedis: UseRedis,
): Promise<object> {
    const name = decodeURIComponent(path.split(INPUTS).at(-1) ?? '');
    const offerId = name.split(NAME_BORDER).at(-1) ?? '';
    await withRedis((redis) => redis.hdel(PRETEND_PRODUCTS, offerId));
    return {};
}

async function listProducts(withRedis: UseRedis): Promise<object> {
    const [kept, reasons] = await withRedis((redis) =>
        Promise.all([
            redis.hvals(PRETEND_PRODUCTS),
            redis.hgetall(PRETEND_REFUSALS),
        ]),
    );
    return {
        products: kept.map((text) => {
            const product = Product.parse(JSON.parse(text));
            const description = reasons[product.offerId];
            return {
                ...product,
                productStatus: {
                    itemLevelIssues:
                        description === undefined
                            ? []
                            : [{ description, severity: DISAPPROVED }],
                },
            };
        }),
    };
}

export async function answerMerchant(
    request: Request,
    withRedis: UseRedis,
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
        return keepProduct(request, withRedis);
    }
    if (pathname.includes(INPUTS)) {
        return dropProduct(pathname, withRedis);
    }
    return pathname.endsWith(PRODUCTS) ? listProducts(withRedis) : null;
}
