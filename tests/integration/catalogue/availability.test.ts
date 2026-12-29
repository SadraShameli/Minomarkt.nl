import { Modules, ProductStatus } from '@medusajs/framework/utils';
import {
    type AvailabilityItem,
    AvailabilityState,
} from '@minomarkt/medusa/src/workflows/catalogue/availability';
import { readAvailability } from '@minomarkt/medusa/src/workflows/catalogue/read/read-availability';
import { returnAvailability } from '@minomarkt/medusa/src/workflows/catalogue/return-availability';
import {
    nextMidnight,
    setAvailability,
} from '@minomarkt/medusa/src/workflows/catalogue/set-availability';
import { GIVES_WAY } from '@minomarkt/medusa/src/workflows/catalogue/subjects';
import { readCatalogue } from '@minomarkt/medusa/src/workflows/menu/read-catalogue';
import { ProblemCode } from '@minomarkt/shared/problems';
import { ShopProblem } from '@minomarkt/shared/shapes/problem';
import type { StaffPerson } from '@minomarkt/shared/shapes/staff';
import { Role } from '@minomarkt/shared/values/people';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import { type StartedShop, startShop } from '../start.ts';
import {
    actOf,
    choicesOf,
    type MadeGroup,
    makeGroup,
    makeOwner,
    makeProduct,
    problemOf,
    signIn,
} from './catalogue.ts';

const { Off, OffUntilTomorrow, On } = AvailabilityState;
const ON_THE_SITE = { status: ProductStatus.PUBLISHED };

let shop: StartedShop;
let staff: StaffPerson;

async function change(
    id: string,
    seen: AvailabilityState,
    wanted: AvailabilityState,
): Promise<string> {
    const { result } = await setAvailability(shop.scope).run({
        input: { ...actOf(staff), id, seen, wanted },
    });
    return result.id;
}

async function readItem(id: string): Promise<AvailabilityItem | undefined> {
    return (await readAvailability(shop.scope, { id })).found[0];
}

async function makeDish(name = 'Verzonnen gerecht'): Promise<string> {
    const { productId } = await makeProduct(shop.scope, 9, ON_THE_SITE);
    await shop.scope
        .resolve(Modules.PRODUCT)
        .updateProducts(productId, { title: name });
    return productId;
}

async function giveGroup(
    { groupId }: MadeGroup,
    ...dishIds: readonly string[]
): Promise<void> {
    await choicesOf(shop.scope).createDishChoiceGroups(
        dishIds.map((product_id) => ({ group_id: groupId, product_id })),
    );
}

async function isChoiceOn(dishId: string, choiceId: string) {
    const { dishes } = await readCatalogue(shop.scope);
    return dishes
        .find(({ id }) => id === dishId)
        ?.choiceGroups.flatMap(({ choices }) => choices)
        .find(({ id }) => id === choiceId)?.available;
}

beforeAll(async () => {
    shop = await startShop();
    staff = await makeOwner(shop.scope);
});

afterAll(async () => {
    await shop.stop();
});

describe('a dish that is off until tomorrow', () => {
    it('cannot be ordered, says who did it, and comes back', async () => {
        const id = await makeDish();
        await change(id, On, OffUntilTomorrow);
        const midnight = nextMidnight(new Date());
        expect(await readItem(id)).toMatchObject({
            offBy: staff.name,
            offSince: expect.any(String) as unknown,
            offUntil: midnight.toISOString(),
            state: OffUntilTomorrow,
        });
        const { dishes } = await readCatalogue(shop.scope);
        expect(dishes.find((dish) => dish.id === id)?.availability).toBe(
            'sold_out',
        );

        await returnAvailability(
            shop.scope,
            new Date(midnight.getTime() - 60_000),
        );
        expect((await readItem(id))?.state).toBe(OffUntilTomorrow);
        await returnAvailability(shop.scope, midnight);
        expect(await readItem(id)).toMatchObject({
            offBy: null,
            offUntil: null,
            state: On,
        });
    });

    it('is told again when the first time failed', async () => {
        const id = await makeDish();
        await change(id, On, OffUntilTomorrow);
        const midnight = nextMidnight(new Date());
        const emit = vi
            .spyOn(shop.scope.resolve(Modules.EVENT_BUS), 'emit')
            .mockRejectedValueOnce(new Error('invented fault'));
        await expect(returnAvailability(shop.scope, midnight)).rejects.toThrow(
            'invented fault',
        );
        expect((await readItem(id))?.state).toBe(On);
        emit.mockClear();
        await returnAvailability(shop.scope, midnight);
        expect(emit).toHaveBeenCalledWith(
            expect.objectContaining({
                data: expect.objectContaining({
                    dishIds: expect.arrayContaining([id]) as unknown,
                }) as unknown,
            }),
            GIVES_WAY,
        );
        emit.mockClear();
        await returnAvailability(shop.scope, midnight);
        expect(emit).not.toHaveBeenCalled();
        emit.mockRestore();
    });

    it.each([Off, On])(
        'stays as someone put it before midnight: %s',
        async (wanted) => {
            const id = await makeDish();
            await change(id, On, OffUntilTomorrow);
            await change(id, OffUntilTomorrow, wanted);
            await returnAvailability(shop.scope, nextMidnight(new Date()));
            expect((await readItem(id))?.state).toBe(wanted);
        },
    );
});

describe('a choice', () => {
    it('is off for every dish with its group', async () => {
        const [one, other] = [await makeDish(), await makeDish()];
        const group = await makeGroup(shop.scope, [1, 2]);
        const [choiceId = ''] = group.choiceIds;
        await giveGroup(group, one, other);
        await change(choiceId, On, Off);
        expect(await isChoiceOn(one, choiceId)).toBe(false);
        expect(await isChoiceOn(other, choiceId)).toBe(false);
    });

    it('is off at one dish only, and then follows its group', async () => {
        const [one, other] = [await makeDish(), await makeDish()];
        const group = await makeGroup(shop.scope, [1, 2]);
        const [choiceId = ''] = group.choiceIds;
        await giveGroup(group, one, other);
        const rowId = await change(`${one}:${choiceId}`, On, OffUntilTomorrow);
        expect(await isChoiceOn(one, choiceId)).toBe(false);
        expect(await isChoiceOn(other, choiceId)).toBe(true);
        expect((await readAvailability(shop.scope)).off).toContainEqual(
            expect.objectContaining({ id: rowId, state: OffUntilTomorrow }),
        );

        await returnAvailability(shop.scope, nextMidnight(new Date()));
        expect(await isChoiceOn(one, choiceId)).toBe(true);
        await change(choiceId, On, Off);
        expect(await isChoiceOn(one, choiceId)).toBe(false);
    });

    it('is unknown at a dish without its group', async () => {
        const dish = await makeDish();
        const { choiceIds } = await makeGroup(shop.scope, [1]);
        const problem = await problemOf(
            change(`${dish}:${choiceIds[0]}`, On, Off),
        );
        expect(problem?.code).toBe(ProblemCode.NotFound);
    });
});

describe('two people with the same button', () => {
    it('change it once, and the second reads that it was done', async () => {
        const id = await makeDish();
        const problems = await Promise.all([
            problemOf(change(id, On, Off)),
            problemOf(change(id, On, Off)),
        ]);
        const refused = problems.filter((problem) => problem !== null);
        expect(refused).toEqual([
            {
                code: ProblemCode.AlreadyDone,
                values: {
                    at: expect.any(String) as unknown,
                    person: staff.name,
                    state: Off,
                },
            },
        ]);
    });

    it('cannot use a button from before another change', async () => {
        const id = await makeDish();
        await change(id, On, Off);
        const problem = await problemOf(change(id, On, OffUntilTomorrow));
        expect(problem?.code).toBe(ProblemCode.ChangedMeanwhile);
    });
});

describe('the stock number', () => {
    it('does not change when a dish goes off and on', async () => {
        const id = await makeDish();
        const products = shop.scope.resolve(Modules.PRODUCT);
        const before = await products.listProductVariants({ product_id: id });
        await change(id, On, Off);
        await change(id, Off, On);
        const after = await products.listProductVariants({ product_id: id });
        expect(after.map(({ updated_at }) => updated_at)).toEqual(
            before.map(({ updated_at }) => updated_at),
        );
    });
});

describe('the search', () => {
    it('finds the start of a name first, without accents', async () => {
        await makeDish('Broodje Zwéétest');
        await makeDish('Zweetest speciaal');
        const { found } = await readAvailability(shop.scope, {
            words: ' ZWEETEST ',
        });
        expect(found.map(({ name }) => name)).toEqual([
            'Zweetest speciaal',
            'Broodje Zwéétest',
        ]);
    });

    it('gives at most ten', async () => {
        for (let number = 0; number < 11; number += 1) {
            await makeDish(`Veelvoud ${number}`);
        }
        const { found } = await readAvailability(shop.scope, {
            words: 'veelvoud',
        });
        expect(found).toHaveLength(10);
    });
});

describe('the address', () => {
    it('is for staff', async () => {
        const asStaff = await signIn(shop, Role.Staff);
        const id = await makeDish();
        const path = '/admin/shop/availability';
        const body = { id, seen: On, wanted: Off };
        expect(await asStaff('POST', path, body)).toMatchObject({
            answer: { id, state: Off },
            status: 200,
        });
        const again = await asStaff('POST', path, body);
        expect(again.status).toBe(409);
        expect(ShopProblem.parse(again.answer).code).toBe(
            ProblemCode.AlreadyDone,
        );
        expect((await asStaff('GET', path)).answer).toMatchObject({
            off: expect.arrayContaining([
                expect.objectContaining({ id }),
            ]) as unknown,
        });
    });
});
