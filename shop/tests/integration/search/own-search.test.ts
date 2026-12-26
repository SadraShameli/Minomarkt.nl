import { Modules, ProductStatus } from '@medusajs/framework/utils';
import { afterAll, beforeAll, expect, it } from 'vitest';

import { DISH_MODULE } from '../../../apps/medusa/src/modules/dish/index.ts';
import type { DishService } from '../../../apps/medusa/src/modules/dish/service.ts';
import { fillList } from '../../../apps/medusa/src/workflows/search/fill-list.ts';
import { searchShop } from '../../../apps/medusa/src/workflows/search/search-shop.ts';
import { type StartedShop, startShop } from '../start.ts';

const DISHES = [
    ['Kipshoarma', 'Met knoflooksaus'],
    ['Pittige wrap', 'Met verse groente'],
    ['Patat', 'Vers gebakken'],
    ['Turkse pizza', 'Met sla en tomaat'],
    ['Broodje döner', 'Met ui'],
    ['Pizza tonijn', 'Met kaas'],
    ['Burger met kip', 'Op een zacht broodje'],
    ['Kapsalon', 'Met sla'],
    ['Falafel vegan', 'Met hummus'],
    ['Pizza kip', 'Met paprika'],
] as const;

let shop: StartedShop;
const names = new Map<string, string>();

async function find(word: string): Promise<(string | undefined)[]> {
    const { dishIds } = await searchShop(shop.scope, { kind: null, word });
    return dishIds.map((id) => names.get(id));
}

beforeAll(async () => {
    shop = await startShop();
    const products = await shop.scope.resolve(Modules.PRODUCT).createProducts(
        DISHES.map(([title, subtitle]) => ({
            status: ProductStatus.PUBLISHED,
            subtitle,
            title,
        })),
    );
    await shop.scope
        .resolve<DishService>(DISH_MODULE)
        .createDishDetails(products.map(({ id }) => ({ product_id: id })));
    for (const { id, title } of products) {
        names.set(id, title);
    }
    const list = shop.scope.resolve(Modules.SEARCH);
    await expect
        .poll(
            async () => {
                await list.reindex({ index: 'dishes' });
                return (await find('kapsalon')).length;
            },
            { timeout: 60_000 },
        )
        .toBeGreaterThan(0);
});

afterAll(async () => {
    await shop?.stop();
});

it.each([
    ['shoarma', 'Kipshoarma'],
    ['sjoarma', 'Kipshoarma'],
    ['shawarma', 'Kipshoarma'],
    ['spicy', 'Pittige wrap'],
    ['pikant', 'Pittige wrap'],
    ['friet', 'Patat'],
    ['frietjes', 'Patat'],
    ['patatje', 'Patat'],
    ['lahmacun', 'Turkse pizza'],
    ['kebab', 'Broodje döner'],
    ['vis', 'Pizza tonijn'],
    ['kipburger', 'Burger met kip'],
    ['kapsaln', 'Kapsalon'],
    ['vegan', 'Falafel vegan'],
    ['pizza met kip', 'Pizza kip'],
])('finds with %s first %s', async (word, name) => {
    expect((await find(word))[0]).toBe(name);
});

it.each(['halal', 'veganistisch'])(
    'finds nothing with %s when no dish says so',
    async (word) => {
        await expect(find(word)).resolves.toEqual([]);
    },
);

it('makes no difference to a list that is up to date', async () => {
    const changes = [];
    for await (const some of fillList(shop.scope, 'dishes', {
        catchup: { since: new Date() },
    })) {
        changes.push(...some);
    }
    expect(changes).toEqual([]);
});

it('gives first what sold more, of two equally good results', async () => {
    const products = await shop.scope.resolve(Modules.PRODUCT).createProducts(
        ['Soep maan', 'Soep zon'].map((title) => ({
            status: ProductStatus.PUBLISHED,
            title,
        })),
    );
    await shop.scope.resolve<DishService>(DISH_MODULE).createDishDetails(
        products.map(({ id, title }) => ({
            product_id: id,
            sales_rank: title === 'Soep zon' ? 1 : 2,
        })),
    );
    for (const { id, title } of products) {
        names.set(id, title);
    }
    await expect
        .poll(
            async () => {
                await shop.scope
                    .resolve(Modules.SEARCH)
                    .reindex({ index: 'dishes' });
                return find('soep');
            },
            { timeout: 60_000 },
        )
        .toEqual(['Soep zon', 'Soep maan']);
});
