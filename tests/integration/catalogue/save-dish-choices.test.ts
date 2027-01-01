import { Modules } from '@medusajs/framework/utils';
import { readDishChoices } from '@minomarkt/medusa/src/workflows/catalogue/read/read-dish-choices';
import { saveDishChoices } from '@minomarkt/medusa/src/workflows/catalogue/save-dish-choices';
import type { DishChoicesInput } from '@minomarkt/medusa/src/workflows/catalogue/schemas';
import { readVariantStock } from '@minomarkt/medusa/src/workflows/catalogue/variant-stock';
import { readDishContent } from '@minomarkt/medusa/src/workflows/catalogue/write-version';
import { readCatalogue } from '@minomarkt/medusa/src/workflows/menu/read-catalogue';
import { ProblemCode } from '@minomarkt/shared/problems';
import type { StaffPerson } from '@minomarkt/shared/shapes/staff';
import { Role } from '@minomarkt/shared/values/people';
import {
    afterAll,
    beforeAll,
    beforeEach,
    describe,
    expect,
    it,
    vi,
} from 'vitest';

import { type StartedShop, startShop } from '../start.ts';
import {
    actOf,
    choicesOf,
    dishesOf,
    type MadeGroup,
    makeGroup,
    makeOwner,
    makeProduct,
    problemOf,
    signIn,
} from './catalogue.ts';

type WantedChoice = DishChoicesInput['choices'][number];

let shop: StartedShop;
let owner: StaffPerson;
let dishId: string;
let otherId: string;
let group: MadeGroup;
let firstId: string;
let secondId: string;

function own(choiceId: string, more: Partial<WantedChoice> = {}): WantedChoice {
    return {
        available: null,
        choice_id: choiceId,
        label: null,
        price_cents: null,
        ...more,
    };
}

async function save(
    productId: string,
    choices: WantedChoice[],
    groupIds: string[] = [group.groupId],
    seen?: string,
) {
    const state = seen ?? (await readDishChoices(shop.scope, productId)).state;
    const { result } = await saveDishChoices(shop.scope).run({
        input: {
            ...actOf(owner),
            productId,
            state,
            wanted: { choices, group_ids: groupIds },
        },
    });
    return result;
}

async function ownOf(productId: string, choiceId: string) {
    const { groups } = await readDishChoices(shop.scope, productId);
    return groups
        .flatMap(({ choices }) => choices)
        .find(({ id }) => id === choiceId)?.own;
}

async function shownOf(productId: string, choiceId: string) {
    const { dishes } = await readCatalogue(shop.scope, productId);
    return dishes
        .find(({ id }) => id === productId)
        ?.choiceGroups.flatMap(({ choices }) => choices)
        .find(({ id }) => id === choiceId);
}

async function countVariants(productId: string): Promise<number> {
    const variants = await shop.scope
        .resolve(Modules.PRODUCT)
        .listProductVariants({ product_id: productId });
    return variants.length;
}

beforeAll(async () => {
    shop = await startShop();
    owner = await makeOwner(shop.scope);
});

afterAll(async () => {
    await shop.stop();
});

beforeEach(async () => {
    group = await makeGroup(shop.scope, [0.5, 0.75]);
    [firstId = '', secondId = ''] = group.choiceIds;
    dishId = (await makeProduct(shop.scope, 9)).productId;
    otherId = (await makeProduct(shop.scope, 8)).productId;
    for (const productId of [dishId, otherId]) {
        await save(productId, []);
    }
});

it('has the start answer of the menu, also for a draft', async () => {
    await choicesOf(shop.scope).updateChoices({
        id: secondId,
        preselected: true,
    });
    const { groups } = await readDishChoices(shop.scope, dishId);
    const answers = groups.flatMap(({ choices }) => choices);
    expect(answers.map(({ id }) => id)).toEqual([firstId, secondId]);
    for (const { id, isStartAnswer } of answers) {
        const shown = await shownOf(dishId, id);
        expect(shown?.startAnswer).toBe(isStartAnswer);
        expect(isStartAnswer).toBe(id === secondId);
    }
});

describe('the choices of one dish', () => {
    it('change nothing at another dish with the same group', async () => {
        const before = await readDishChoices(shop.scope, otherId);
        await save(dishId, [
            own(firstId, { label: 'Extra veel', price_cents: 90, stock: 3 }),
            own(secondId, { available: false }),
        ]);
        expect(await shownOf(dishId, firstId)).toMatchObject({
            available: true,
            label: 'Extra veel',
            priceCents: 90,
            stock: 3,
        });
        expect(await shownOf(dishId, secondId)).toMatchObject({
            available: false,
        });
        expect(await readDishChoices(shop.scope, otherId)).toEqual(before);
        expect(await shownOf(otherId, firstId)).toMatchObject({
            available: true,
            label: 'Keuze 0',
            priceCents: 50,
            stock: null,
        });
    });

    it('are as in the group when all is empty again', async () => {
        await save(dishId, [own(firstId, { label: 'Eigen', stock: 3 })]);
        expect(await countVariants(dishId)).toBe(2);
        await save(dishId, [own(firstId, { stock: null })]);
        expect(await countVariants(dishId)).toBe(1);
        expect(
            await choicesOf(shop.scope).listDishChoices({
                product_id: dishId,
            }),
        ).toEqual([]);
    });

    it('have an own variant only with an own stock', async () => {
        await save(dishId, [own(firstId, { price_cents: 90 })]);
        expect(await countVariants(dishId)).toBe(1);
        await save(dishId, [own(firstId, { price_cents: 90, stock: 0 })]);
        expect(await shownOf(dishId, firstId)).toMatchObject({
            available: false,
            stock: 0,
        });
        await save(dishId, [own(firstId, { price_cents: 95 })]);
        expect(await ownOf(dishId, firstId)).toMatchObject({
            priceCents: 95,
            stock: 0,
        });
    });

    it('refuse a stock number after a sale that nobody saw', async () => {
        await save(dishId, [own(firstId, { stock: 10 })]);
        const [choice] = await choicesOf(shop.scope).listDishChoices({
            choice_id: firstId,
            product_id: dishId,
        });
        const variantId = choice?.variant_id ?? '';
        const place = (await readVariantStock(shop.scope, [variantId])).get(
            variantId,
        );
        await shop.scope
            .resolve(Modules.INVENTORY)
            .adjustInventory(place?.itemId ?? '', place?.locationId ?? '', -2);
        const problem = await problemOf(
            save(dishId, [own(firstId, { seen_stock: 10, stock: 15 })]),
        );
        expect(problem).toMatchObject({
            code: ProblemCode.StockChanged,
            values: { now: 8 },
        });
        expect((await ownOf(dishId, firstId))?.stock).toBe(8);
        await save(dishId, [own(firstId, { seen_stock: 8, stock: 15 })]);
        expect((await ownOf(dishId, firstId))?.stock).toBe(15);
    });

    it('follow the order of the groups', async () => {
        const drinks = await makeGroup(shop.scope, [2]);
        await save(dishId, [], [drinks.groupId, group.groupId]);
        const { groups } = await readDishChoices(shop.scope, dishId);
        expect(groups.map(({ id }) => id)).toEqual([
            drinks.groupId,
            group.groupId,
        ]);
        const { choice_groups } = await readDishContent(shop.scope, dishId);
        expect(choice_groups.map(({ position }) => position)).toEqual([0, 1]);
    });

    it('keep the dish and its price when a group goes', async () => {
        await save(dishId, [own(firstId, { stock: 3 })]);
        await save(dishId, [], []);
        expect(await countVariants(dishId)).toBe(1);
        const { choices, price_cents } = await readDishContent(
            shop.scope,
            dishId,
        );
        expect(choices).toEqual([]);
        expect(price_cents).toBe(900);
    });
});

describe('what staff switched off', () => {
    it('stays off until its time when the owner changes a name', async () => {
        await choicesOf(shop.scope).createDishChoices({
            available: false,
            choice_id: firstId,
            off_by: owner.id,
            off_until: new Date('2027-01-09T23:00:00Z'),
            product_id: dishId,
        });
        await save(dishId, [
            own(firstId, { available: false, label: 'Andere naam' }),
        ]);
        expect(await ownOf(dishId, firstId)).toMatchObject({
            available: false,
            label: 'Andere naam',
            offUntil: '2027-01-09T23:00:00.000Z',
        });
    });

    it('is not switched on again by an old page', async () => {
        const { state } = await readDishChoices(shop.scope, dishId);
        await choicesOf(shop.scope).createDishChoices({
            available: false,
            choice_id: firstId,
            product_id: dishId,
        });
        const problem = await problemOf(
            save(dishId, [own(firstId)], [group.groupId], state),
        );
        expect(problem?.code).toBe(ProblemCode.ChangedMeanwhile);
    });
});

describe('a refusal', () => {
    it('comes for a group or choice that is not there', async () => {
        const other = await makeGroup(shop.scope, [1]);
        for (const work of [
            () => save(dishId, [], ['gone']),
            () => save(dishId, [own(other.choiceIds[0] ?? '')]),
        ]) {
            const problem = await problemOf(work());
            expect(problem?.code).toBe(ProblemCode.DetailsMissing);
        }
    });

    it('leaves all as it was when the save fails halfway', async () => {
        await save(dishId, [own(firstId, { label: 'Eigen', stock: 3 })]);
        const before = await readDishChoices(shop.scope, dishId);
        const fault = vi
            .spyOn(dishesOf(shop.scope), 'createCatalogueVersions')
            .mockRejectedValueOnce(new Error('Invented fault'));
        await expect(
            save(dishId, [
                own(firstId, { stock: null }),
                own(secondId, { stock: 7 }),
            ]),
        ).rejects.toMatchObject({ message: 'Invented fault' });
        fault.mockRestore();
        expect(await readDishChoices(shop.scope, dishId)).toEqual(before);
        expect(await countVariants(dishId)).toBe(2);
    });

    it('comes for staff', async () => {
        const asStaff = await signIn(shop, Role.Staff);
        const { state } = await readDishChoices(shop.scope, dishId);
        const path = `/admin/shop/dishes/${dishId}/choices`;
        const body = { choices: [], group_ids: [], state };
        expect((await asStaff('POST', path, body)).status).toBe(403);
        const asOwner = await signIn(shop, Role.Owner);
        expect((await asOwner('POST', path, body)).status).toBe(200);
    });
});
