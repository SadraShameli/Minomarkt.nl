import {
    isLocalAddressTaken,
    type LocalAddressesForOwner,
    readLocalAddresses,
} from '@minomarkt/medusa/src/workflows/catalogue/read/read-local-addresses';
import { saveLocalAddresses } from '@minomarkt/medusa/src/workflows/catalogue/save-local-addresses';
import { saveTerm } from '@minomarkt/medusa/src/workflows/catalogue/save-term';
import { readEveryAddress } from '@minomarkt/medusa/src/workflows/menu/local-addresses';
import { ProblemCode } from '@minomarkt/shared/problems';
import type { StaffPerson } from '@minomarkt/shared/shapes/staff';
import { TermKind } from '@minomarkt/shared/values/catalogue';
import { afterAll, beforeAll, expect, it } from 'vitest';

import { type StartedShop, startShop } from '../start.ts';
import { actOf, makeOwner, problemOf } from './catalogue.ts';

const KIND = TermKind.Ingredient;
const NONE: LocalAddressesForOwner['addresses'] = {
    ar: null,
    de: null,
    en: null,
    fa: null,
    pl: null,
    tr: null,
    uk: null,
};

let shop: StartedShop;
let owner: StaffPerson;

beforeAll(async () => {
    shop = await startShop();
    owner = await makeOwner(shop.scope);
});

afterAll(() => shop.stop());

async function makeIngredient(address: string): Promise<string> {
    const { result } = await saveTerm(shop.scope).run({
        input: {
            ...actOf(owner),
            target: { kind: KIND, termId: null },
            wanted: { address, description: null, name: address },
        },
    });
    return result.termId;
}

function save(thingId: string, addresses: Partial<typeof NONE>) {
    return saveLocalAddresses(shop.scope).run({
        input: {
            ...actOf(owner),
            addresses: { ...NONE, ...addresses },
            kind: KIND,
            thingId,
        },
    });
}

it('keeps one address per language, and frees the one before', async () => {
    const id = await makeIngredient(crypto.randomUUID());
    const [first, second] = [crypto.randomUUID(), crypto.randomUUID()];
    await save(id, { pl: first });
    await save(id, { pl: second });
    expect((await readLocalAddresses(shop.scope, KIND, id)).addresses).toEqual({
        ...NONE,
        pl: second,
    });
    const { current } = await readEveryAddress(shop.scope);
    expect(current[id]).toEqual({ pl: second });
    const other = await makeIngredient(crypto.randomUUID());
    await save(other, { pl: first });
    await save(id, {});
    const after = await readEveryAddress(shop.scope);
    expect(after.current[other]).toEqual({ pl: first });
    expect(after.current[id]).toBeUndefined();
});

it('refuses the address of another, in both directions', async () => {
    const taken = crypto.randomUUID();
    const [one, other] = [
        await makeIngredient(crypto.randomUUID()),
        await makeIngredient(crypto.randomUUID()),
    ];
    await save(one, { tr: taken });
    const problem = await problemOf(save(other, { pl: taken }));
    expect(problem).toMatchObject({
        code: ProblemCode.DetailsMissing,
        values: { fields: [{ field: 'addresses.pl' }] },
    });
    expect(await isLocalAddressTaken(shop.scope, [KIND], taken, one)).toBe(
        false,
    );
    expect(await problemOf(makeIngredient(taken))).toMatchObject({
        code: ProblemCode.DetailsMissing,
        values: { fields: [{ field: 'address' }] },
    });
});
