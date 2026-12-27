import { request as requests } from '@playwright/test';
import { z } from 'zod';

import {
    type CatalogueMaker,
    read,
    send,
    signInMaker,
} from '../e2e/fixtures/catalogue-maker.ts';
import leaveAsFound from '../e2e/fixtures/leave-as-found.ts';

const NAME = 'Verzonnen druk';
const ADDRESS = 'verzonnen-druk';
const FEW_PORTIONS = 20;
const ONLY_REMOVE = 'away';

const Products = z.object({ products: z.array(z.object({ id: z.string() })) });

z.object({ SHOP_MODE: z.enum(['local', 'test']) }).parse(process.env);

async function removeOld(make: CatalogueMaker): Promise<void> {
    const { products } = await read(
        make.page,
        `/admin/products?fields=id&handle=${ADDRESS}`,
        Products,
    );
    for (const { id } of products) {
        await make.stock(id, { number: null });
        const path = `/admin/products/${id}`;
        const answer = await send(make.page, path, {}, 'delete');
        if (!answer.ok()) {
            throw new Error(`${path} answers ${answer.status()}.`);
        }
    }
}

const request = await requests.newContext();
try {
    const make = await signInMaker(request);
    await removeOld(make);
    if (process.argv.includes(ONLY_REMOVE)) {
        console.log(`${NAME} is gone.`);
    } else {
        const { id } = await make.dish({ name: NAME });
        await make.stock(id, { number: FEW_PORTIONS });
        console.log(`${NAME} has ${FEW_PORTIONS} portions.`);
    }
} finally {
    await request.dispose();
    await leaveAsFound();
}
