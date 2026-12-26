import { randomUUID } from 'node:crypto';

import type { Event } from '@medusajs/framework/types';
import {
    ContainerRegistrationKeys,
    Modules,
} from '@medusajs/framework/utils';
import { ShopEvent } from '@minomarkt/shared/events';
import { ProblemCode } from '@minomarkt/shared/problems';
import type { StaffPerson } from '@minomarkt/shared/shapes/staff';
import { TermKind } from '@minomarkt/shared/values/catalogue';
import { Role } from '@minomarkt/shared/values/people';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import { CHOICES_MODULE } from '../../../apps/medusa/src/modules/choices/index.ts';
import { DISH_MODULE } from '../../../apps/medusa/src/modules/dish/index.ts';
import { PEOPLE_MODULE } from '../../../apps/medusa/src/modules/people/index.ts';
import type { PeopleService } from '../../../apps/medusa/src/modules/people/service.ts';
import { joinTerms } from '../../../apps/medusa/src/workflows/catalogue/join-terms.ts';
import {
    readTerm,
    readTermList,
} from '../../../apps/medusa/src/workflows/catalogue/read/read-terms.ts';
import { removeTerm } from '../../../apps/medusa/src/workflows/catalogue/remove-term.ts';
import { saveTerm } from '../../../apps/medusa/src/workflows/catalogue/save-term.ts';
import type { TermInput } from '../../../apps/medusa/src/workflows/catalogue/schemas.ts';
import { type StartedShop, startShop } from '../start.ts';
import {
    actOf,
    choicesOf,
    makeGroup,
    makeOwner,
    makeProduct,
    problemOf,
    signIn,
} from './catalogue.ts';

let shop: StartedShop;
let owner: StaffPerson;

function term(name: string, address: string = randomUUID()): TermInput {
    return { address, description: null, drawing: null, name };
}

async function make(
    wanted: TermInput,
    kind: TermKind = TermKind.Allergen,
): Promise<string> {
    const { result } = await saveTerm(shop.scope).run({
        input: { ...actOf(owner), target: { kind, termId: null }, wanted },
    });
    return result.termId;
}

async function change(
    termId: string,
    wanted: TermInput,
    seen?: string,
): Promise<readonly string[]> {
    const state = seen ?? (await readTerm(shop.scope, termId)).state;
    const { result } = await saveTerm(shop.scope).run({
        input: { ...actOf(owner), target: { state, termId }, wanted },
    });
    return result.fields;
}

function join(termId: string, goneId: string): Promise<unknown> {
    return joinTerms(shop.scope).run({
        input: { ...actOf(owner), goneId, termId },
    });
}

function remove(termId: string): Promise<unknown> {
    return removeTerm(shop.scope).run({ input: { ...actOf(owner), termId } });
}

function ofDish(productId: string, termId: string) {
    return {
        [Modules.PRODUCT]: { product_id: productId },
        [DISH_MODULE]: { dish_term_id: termId },
    };
}

function ofChoice(choiceId: string, termId: string) {
    return {
        [CHOICES_MODULE]: { choice_id: choiceId },
        [DISH_MODULE]: { dish_term_id: termId },
    };
}

async function movedAddresses(work: () => Promise<unknown>) {
    const emit = vi.spyOn(shop.scope.resolve(Modules.EVENT_BUS), 'emit');
    try {
        await work();
        return emit.mock.calls
            .flatMap(([messages]): Event[] => [messages].flat())
            .filter(({ name }) => name === ShopEvent.AddressChanged)
            .map(({ data }) => data);
    } finally {
        emit.mockRestore();
    }
}

beforeAll(async () => {
    shop = await startShop();
    owner = await makeOwner(shop.scope);
});

afterAll(async () => {
    await shop?.stop();
});

describe('saving a term', () => {
    it('keeps an address once per kind', async () => {
        const address = randomUUID();
        await make(term('Melk', address));
        const problem = await problemOf(make(term('Zuivel', address)));
        expect(problem).toMatchObject({
            code: ProblemCode.DetailsMissing,
            values: { fields: [{ field: 'address' }] },
        });
        await expect(
            make(term('Melk', address), TermKind.Ingredient),
        ).resolves.toEqual(expect.any(String));
    });

    it('sends one event when the address changes, else none', async () => {
        const [oldAddress, newAddress] = [randomUUID(), randomUUID()];
        const id = await make(term('Noten', oldAddress));
        expect(
            await movedAddresses(() =>
                change(id, term('Nootjes', oldAddress)),
            ),
        ).toEqual([]);
        expect(
            await movedAddresses(() =>
                change(id, term('Nootjes', newAddress)),
            ),
        ).toEqual([{ id, kind: TermKind.Allergen, newAddress, oldAddress }]);
    });

    it('refuses what somebody else changed in between', async () => {
        const id = await make(term('Ei'));
        const { state } = await readTerm(shop.scope, id);
        await change(id, term('Eieren'));
        const problem = await problemOf(change(id, term('Eitje'), state));
        expect(problem?.code).toBe(ProblemCode.ChangedMeanwhile);
    });
});

describe('joining two terms', () => {
    it('leaves one at every dish, choice and customer, once', async () => {
        const link = shop.scope.resolve(ContainerRegistrationKeys.LINK);
        const goneAddress = randomUUID();
        const kept = await make(term('Melk'));
        const gone = await make(term('Lactose', goneAddress));
        const [both, onlyGone] = [
            await makeProduct(shop.scope, 5),
            await makeProduct(shop.scope, 6),
        ];
        const { choiceIds } = await makeGroup(shop.scope, [1, 2]);
        const [first = '', second = ''] = choiceIds;
        await link.create([
            ofDish(both.productId, kept),
            ofDish(both.productId, gone),
            ofDish(onlyGone.productId, gone),
            ofChoice(first, kept),
            ofChoice(first, gone),
            ofChoice(second, gone),
        ]);
        const people = shop.scope.resolve<PeopleService>(PEOPLE_MODULE);
        const profile = await people.createCustomerProfiles({
            allergens: [gone, kept],
            customer_id: `cus_${randomUUID()}`,
        });

        const { address } = await readTerm(shop.scope, kept);
        expect(await movedAddresses(() => join(kept, gone))).toEqual([
            {
                id: kept,
                kind: TermKind.Allergen,
                newAddress: address,
                oldAddress: goneAddress,
            },
        ]);

        const after = await readTerm(shop.scope, kept);
        expect(after.dishes.map(({ id }) => id).toSorted()).toEqual(
            [both.productId, onlyGone.productId].toSorted(),
        );
        expect(after.choices.map(({ id }) => id).toSorted()).toEqual(
            [first, second].toSorted(),
        );
        const [customer] = await people.listCustomerProfiles({
            id: profile.id,
        });
        expect(customer?.allergens).toEqual([kept]);
        const problem = await problemOf(readTerm(shop.scope, gone));
        expect(problem?.code).toBe(ProblemCode.NotFound);
    });

    it('refuses itself and another kind', async () => {
        const allergen = await make(term('Soja'));
        const diet = await make(term('Vegan'), TermKind.Diet);
        for (const other of [allergen, diet]) {
            const problem = await problemOf(join(allergen, other));
            expect(problem?.code).toBe(ProblemCode.DetailsMissing);
        }
    });
});

describe('deleting a term', () => {
    it('is refused while a dish or choice has it', async () => {
        const link = shop.scope.resolve(ContainerRegistrationKeys.LINK);
        const id = await make(term('Mosterd'));
        const { productId } = await makeProduct(shop.scope, 5);
        const { choiceIds, groupId } = await makeGroup(shop.scope, [1]);
        const [choiceId = ''] = choiceIds;
        await choicesOf(shop.scope).createDishChoiceGroups({
            group_id: groupId,
            product_id: productId,
        });
        const links = [ofDish(productId, id), ofChoice(choiceId, id)];
        await link.create(links);
        expect(await problemOf(remove(id))).toMatchObject({
            code: ProblemCode.StillUsed,
            values: { by: [{ id: productId }, { id: choiceId }] },
        });
        await link.dismiss(links);
        await remove(id);
        const left = await readTermList(shop.scope);
        expect(left.some((one) => one.id === id)).toBe(false);
    });
});

describe('the addresses', () => {
    it('are only for the owner', async () => {
        const path = '/admin/shop/terms';
        const body = { ...term('Pinda'), kind: TermKind.Allergen };
        const asStaff = await signIn(shop, Role.Staff);
        expect((await asStaff('POST', path, body)).status).toBe(403);
        const asOwner = await signIn(shop, Role.Owner);
        expect((await asOwner('POST', path, body)).status).toBe(200);
        expect(await asOwner('GET', path)).toMatchObject({
            answer: { terms: expect.any(Array) },
            status: 200,
        });
    });
});
