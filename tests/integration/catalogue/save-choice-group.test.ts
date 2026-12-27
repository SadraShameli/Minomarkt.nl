import { Modules } from '@medusajs/framework/utils';
import {
    readChoiceGroup,
    readChoiceGroupList,
} from '@minomarkt/medusa/src/workflows/catalogue/read/read-choice-groups';
import { removeChoiceGroup } from '@minomarkt/medusa/src/workflows/catalogue/remove-choice-group';
import { saveChoiceGroup } from '@minomarkt/medusa/src/workflows/catalogue/save-choice-group';
import type {
    ChoiceGroupInput,
    ChoiceInput,
} from '@minomarkt/medusa/src/workflows/catalogue/schemas';
import { ProblemCode } from '@minomarkt/shared/problems';
import type { StaffPerson } from '@minomarkt/shared/shapes/staff';
import { ChoiceKind, TermKind } from '@minomarkt/shared/values/catalogue';
import { Role } from '@minomarkt/shared/values/people';
import { like } from '@minomarkt/tests/like';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import { type StartedShop, startShop } from '../start.ts';
import {
    actOf,
    choicesOf,
    makeOwner,
    makeProduct,
    makeTerm,
    problemOf,
    signIn,
} from './catalogue.ts';

let shop: StartedShop;
let owner: StaffPerson;

function choice(label: string, more: Partial<ChoiceInput> = {}): ChoiceInput {
    return {
        allergen_ids: [],
        available: true,
        id: null,
        ingredient_id: null,
        label,
        preselected: false,
        price_cents: 50,
        short_text: null,
        ...more,
    };
}

function group(more: Partial<ChoiceGroupInput> = {}): ChoiceGroupInput {
    return {
        choices: [choice('Knoflook'), choice('Pittig', { price_cents: 75 })],
        help_text: null,
        kind: ChoiceKind.Multiple,
        maximum: 0,
        minimum: 0,
        required: false,
        shown_when: null,
        staff_name: 'Saus bij pizza',
        title: 'Saus',
        ...more,
    };
}

async function save(
    wanted: ChoiceGroupInput,
    groupId: string | null = null,
    seen?: string,
): Promise<string> {
    const state =
        groupId === null
            ? null
            : (seen ?? (await readChoiceGroup(shop.scope, groupId)).state);
    const { result } = await saveChoiceGroup(shop.scope).run({
        input: { ...actOf(owner), groupId, state, wanted },
    });
    return result.groupId;
}

function remove(groupId: string): Promise<unknown> {
    return removeChoiceGroup(shop.scope).run({
        input: { ...actOf(owner), groupId },
    });
}

beforeAll(async () => {
    shop = await startShop();
    owner = await makeOwner(shop.scope);
});

afterAll(async () => {
    await shop.stop();
});

describe('a new group', () => {
    it.each([
        [ChoiceKind.Single, 0, 1, 1],
        [ChoiceKind.Single, 1, 7, 1],
        [ChoiceKind.Multiple, 0, 0, 0],
        [ChoiceKind.Multiple, 1, 2, 2],
        [ChoiceKind.Multiple, 1, 3, 3],
        [ChoiceKind.Multiple, 0, 32, 32],
    ])('%s from %i to %i', async (kind, minimum, maximum, kept) => {
        const id = await save(group({ kind, maximum, minimum }));
        expect(await readChoiceGroup(shop.scope, id)).toMatchObject({
            kind,
            maximum: kept,
            minimum,
        });
    });

    it('keeps price, stock and terms, also for two equal names', async () => {
        const allergen = await makeTerm(shop.scope);
        const ingredient = await makeTerm(shop.scope, TermKind.Ingredient);
        const id = await save(
            group({
                choices: [
                    choice('Kaas', {
                        allergen_ids: [allergen],
                        ingredient_id: ingredient,
                        stock: 4,
                    }),
                    choice('Kaas', { price_cents: 0 }),
                ],
            }),
        );
        const { choices } = await readChoiceGroup(shop.scope, id);
        expect(choices).toMatchObject([
            {
                allergen_ids: [allergen],
                ingredient_id: ingredient,
                label: 'Kaas',
                price_cents: 50,
                stock: 4,
            },
            { label: 'Kaas', price_cents: 0, stock: null },
        ]);
        const variants = await shop.scope
            .resolve(Modules.PRODUCT)
            .listProductVariants(
                { id: choices.map(({ variant_id }) => variant_id) },
                { relations: ['product'] },
            );
        expect(variants.map(({ product }) => product?.handle)).toEqual([
            'keuzes',
            'keuzes',
        ]);
    });
});

describe('changing a group', () => {
    it('keeps the ids, the order and what is not mentioned', async () => {
        const id = await save(
            group({
                choices: [
                    choice('Een', { stock: 4 }),
                    choice('Twee'),
                    choice('Drie'),
                ],
            }),
        );
        const { choices } = await readChoiceGroup(shop.scope, id);
        const [one, , three] = choices;
        await save(
            group({
                choices: [
                    choice('Drie anders', {
                        available: false,
                        id: three?.id ?? '',
                        price_cents: 90,
                    }),
                    choice('Een', { id: one?.id ?? '' }),
                    choice('Vier'),
                ],
                title: 'Andere titel',
            }),
            id,
        );
        const after = await readChoiceGroup(shop.scope, id);
        expect(after.title).toBe('Andere titel');
        expect(after.choices).toMatchObject([
            {
                available: false,
                id: three?.id,
                label: 'Drie anders',
                price_cents: 90,
            },
            { id: one?.id, label: 'Een', stock: 4 },
            { label: 'Vier' },
        ]);
    });

    it('leaves all as it was when it fails halfway', async () => {
        const id = await save(group());
        const before = await readChoiceGroup(shop.scope, id);
        const fault = vi
            .spyOn(choicesOf(shop.scope), 'softDeleteChoices')
            .mockRejectedValueOnce(new Error('Invented fault'));
        await expect(
            save(group({ choices: [choice('Nieuw')], title: 'Half' }), id),
        ).rejects.toMatchObject({ message: 'Invented fault' });
        fault.mockRestore();
        expect(await readChoiceGroup(shop.scope, id)).toEqual(before);
    });

    it('refuses what somebody else changed in between', async () => {
        const id = await save(group());
        const { state } = await readChoiceGroup(shop.scope, id);
        await save(group({ title: 'Van een ander' }), id);
        const problem = await problemOf(save(group(), id, state));
        expect(problem?.code).toBe(ProblemCode.ChangedMeanwhile);
    });

    it('refuses an unknown term, and an allergen as ingredient', async () => {
        const allergen = await makeTerm(shop.scope);
        for (const wrong of [
            { allergen_ids: ['gone'] },
            { ingredient_id: allergen },
        ]) {
            const problem = await problemOf(
                save(group({ choices: [choice('Kaas', wrong)] })),
            );
            expect(problem?.code).toBe(ProblemCode.DetailsMissing);
        }
    });
});

describe('a condition', () => {
    it('is kept, and never becomes a circle', async () => {
        const first = await save(group({ staff_name: 'Drankje erbij' }));
        const [yes] = (await readChoiceGroup(shop.scope, first)).choices;
        const shownWhen = { choice_ids: [yes?.id ?? ''], group_id: first };
        const second = await save(
            group({ shown_when: shownWhen, staff_name: 'Welk drankje' }),
        );
        const { choices, shown_when } = await readChoiceGroup(
            shop.scope,
            second,
        );
        expect(shown_when).toEqual(shownWhen);
        const problem = await problemOf(
            save(
                group({
                    shown_when: {
                        choice_ids: [choices[0]?.id ?? ''],
                        group_id: second,
                    },
                }),
                first,
            ),
        );
        expect(problem?.code).toBe(ProblemCode.ConditionCircle);
        expect(await problemOf(remove(first))).toMatchObject({
            code: ProblemCode.StillUsed,
            values: { by: [{ id: second, name: 'Welk drankje' }] },
        });
    });
});

describe('deleting a group', () => {
    it('is refused with the names of the dishes that use it', async () => {
        const id = await save(group());
        const dish = await makeProduct(shop.scope, 9);
        const row = await choicesOf(shop.scope).createDishChoiceGroups({
            group_id: id,
            product_id: dish.productId,
        });
        expect(await problemOf(remove(id))).toEqual({
            code: ProblemCode.StillUsed,
            values: {
                by: [{ id: dish.productId, name: 'Verzonnen gerecht' }],
            },
        });
        const listed = await readChoiceGroupList(shop.scope);
        expect(listed.find((one) => one.id === id)?.dishCount).toBe(1);
        await choicesOf(shop.scope).deleteDishChoiceGroups([row.id]);
        await remove(id);
        const problem = await problemOf(readChoiceGroup(shop.scope, id));
        expect(problem?.code).toBe(ProblemCode.NotFound);
    });
});

describe('the addresses', () => {
    it('are only for the owner', async () => {
        const asStaff = await signIn(shop, Role.Staff);
        const asOwner = await signIn(shop, Role.Owner);
        const path = '/admin/shop/choice-groups';
        expect((await asStaff('GET', path)).status).toBe(403);
        expect((await asStaff('POST', path, group())).status).toBe(403);
        const made = await asOwner('POST', path, group());
        expect(made).toMatchObject({
            answer: { groupId: like.any(String) },
            status: 200,
        });
        const empty = await asOwner('POST', path, group({ choices: [] }));
        expect(empty.status).toBe(400);
    });
});
