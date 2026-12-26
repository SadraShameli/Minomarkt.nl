import { ProductStatus } from '@medusajs/framework/utils';
import { ProblemCode } from '@minomarkt/shared/problems';
import type { StaffPerson } from '@minomarkt/shared/shapes/staff';
import { TermKind, VersionSubject } from '@minomarkt/shared/values/catalogue';
import { afterAll, beforeAll, expect, it, vi } from 'vitest';

import { readDishList } from '../../../apps/medusa/src/workflows/catalogue/read/read-dishes.ts';
import { readTermList } from '../../../apps/medusa/src/workflows/catalogue/read/read-terms.ts';
import {
    saveOrder,
    type SaveOrderBody,
} from '../../../apps/medusa/src/workflows/catalogue/save-order.ts';
import { readMenu } from '../../../apps/medusa/src/workflows/menu/read-menu.ts';
import { type StartedShop, startShop } from '../start.ts';
import {
    actOf,
    dishesOf,
    makeOwner,
    makeProduct,
    problemOf,
} from './catalogue.ts';

let shop: StartedShop;
let owner: StaffPerson;
let dishIds: string[];

async function save(
    ids: string[],
    subject: SaveOrderBody['subject'] = VersionSubject.Dish,
): Promise<readonly string[]> {
    const { result } = await saveOrder(shop.scope).run({
        input: {
            ...actOf(owner),
            order: { ids, subject },
        },
    });
    return result;
}

async function listedIds(): Promise<string[]> {
    return (await readDishList(shop.scope)).map(({ id }) => id);
}

beforeAll(async () => {
    shop = await startShop();
    owner = await makeOwner(shop.scope);
    dishIds = [];
    for (const euros of [5, 6, 7]) {
        const { productId } = await makeProduct(shop.scope, euros, {
            status: ProductStatus.PUBLISHED,
        });
        dishIds.push(productId);
    }
});

afterAll(async () => {
    await shop?.stop();
});

it('keeps the order, also of a dish without details', async () => {
    const [first = '', second = '', third = ''] = dishIds;
    await dishesOf(shop.scope).createDishDetails({ product_id: first });
    const wanted = [third, first, second];
    await save(wanted);
    expect(await listedIds()).toEqual(wanted);
    expect(await save(wanted)).toEqual([]);
});

it('is the order that customers see', async () => {
    const wanted = (await listedIds()).toReversed();
    await save(wanted);
    const { dishes } = await readMenu(shop.scope);
    expect(dishes.map(({ id }) => id)).toEqual(wanted);
});

it('refuses a list that misses a dish made in between', async () => {
    const problem = await problemOf(save(dishIds.slice(1)));
    expect(problem?.code).toBe(ProblemCode.ChangedMeanwhile);
});

it('leaves the order as it was when it fails halfway', async () => {
    const before = await listedIds();
    const fault = vi
        .spyOn(dishesOf(shop.scope), 'createDishDetails')
        .mockRejectedValueOnce(new Error('Invented fault'));
    await expect(save(before.toReversed())).rejects.toMatchObject({
        message: 'Invented fault',
    });
    fault.mockRestore();
    expect(await listedIds()).toEqual(before);
});

it('places the terms of one kind and leaves the others alone', async () => {
    const dishes = dishesOf(shop.scope);
    const [milk, nuts, vegan] = await dishes.createDishTerms([
        { address: 'orde-melk', kind: TermKind.Allergen, name: 'Melk' },
        { address: 'orde-noten', kind: TermKind.Allergen, name: 'Noten' },
        {
            address: 'orde-vegan',
            kind: TermKind.Diet,
            name: 'Vegan',
            position: 5,
        },
    ]);
    const wanted = [nuts?.id ?? '', milk?.id ?? ''];
    await save(wanted, TermKind.Allergen);
    const listed = await readTermList(shop.scope);
    expect(
        listed
            .filter(({ kind }) => kind === TermKind.Allergen)
            .map(({ id }) => id),
    ).toEqual(wanted);
    expect(listed.find(({ id }) => id === vegan?.id)?.position).toBe(5);
    const problem = await problemOf(
        save([...wanted, vegan?.id ?? ''], TermKind.Allergen),
    );
    expect(problem?.code).toBe(ProblemCode.ChangedMeanwhile);
});
