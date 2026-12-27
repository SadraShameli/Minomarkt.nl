import { Modules } from '@medusajs/framework/utils';
import { DISH_MODULE } from '@minomarkt/medusa/src/modules/dish/index';
import type { DishService } from '@minomarkt/medusa/src/modules/dish/service';
import { PEOPLE_MODULE } from '@minomarkt/medusa/src/modules/people/index';
import type { PeopleService } from '@minomarkt/medusa/src/modules/people/service';
import {
    readOwnAllergens,
    saveAllergens,
} from '@minomarkt/medusa/src/workflows/menu/save-allergens';
import {
    AllergenConsent,
    type OwnAllergens,
    SaveAllergensInput,
} from '@minomarkt/shared/shapes/own-dishes';
import { TermKind } from '@minomarkt/shared/values/catalogue';
import { ActorKind } from '@minomarkt/shared/values/people';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { type StartedShop, startShop } from '../start.ts';

const TEXT = 'Ja, bewaar mijn verzonnen allergenen.';

let shop: StartedShop;
let customerId: string;
let allergenId: string;
let ingredientId: string;
let number = 0;

async function save(wish: SaveAllergensInput): Promise<OwnAllergens> {
    const { result } = await saveAllergens(shop.scope).run({
        input: { actor: { customerId, kind: ActorKind.Customer }, wish },
    });
    return result;
}

function people(): PeopleService {
    return shop.scope.resolve<PeopleService>(PEOPLE_MODULE);
}

async function readProfile() {
    const [profile] = await people().listCustomerProfiles({
        customer_id: customerId,
    });
    return profile;
}

async function makeTerm(kind: TermKind, name: string): Promise<string> {
    const term = await shop.scope
        .resolve<DishService>(DISH_MODULE)
        .createDishTerms({ address: name, kind, name });
    return term.id;
}

beforeAll(async () => {
    shop = await startShop();
    allergenId = await makeTerm(TermKind.Allergen, 'verzonnen-allergeen');
    ingredientId = await makeTerm(TermKind.Ingredient, 'verzonnen-ui');
});

afterAll(async () => {
    await shop.stop();
});

beforeEach(async () => {
    number += 1;
    const customer = await shop.scope
        .resolve(Modules.CUSTOMER)
        .createCustomers({ email: `allergie-${number}@example.test` });
    customerId = customer.id;
});

describe('save-allergens', () => {
    it('keeps the list with the time and text of the consent', async () => {
        const saved = await save({
            allergenIds: [allergenId, ingredientId, 'invented'],
            consent: true,
            consentText: TEXT,
        });
        expect(saved.consent).toBe(AllergenConsent.Given);
        expect(saved.allergens.map(({ id }) => id)).toEqual([allergenId]);
        const profile = await readProfile();
        expect(profile?.allergens).toEqual([allergenId]);
        expect(profile?.allergens_consent_at).toBeInstanceOf(Date);
        expect(profile?.allergens_consent_text).toBe(TEXT);
    });

    it('keeps the first time and text when the list changes in another language', async () => {
        const wish = { consent: true, consentText: TEXT } as const;
        await save({ ...wish, allergenIds: [allergenId] });
        const first = (await readProfile())?.allergens_consent_at;
        await save({
            allergenIds: [],
            consent: true,
            consentText: 'Yes, keep my invented allergens.',
        });
        const profile = await readProfile();
        expect(profile?.allergens).toEqual([]);
        expect(profile?.allergens_consent_at).toEqual(first);
        expect(profile?.allergens_consent_text).toBe(TEXT);
    });

    it('leaves nothing behind after withdrawing', async () => {
        await save({
            allergenIds: [allergenId],
            consent: true,
            consentText: TEXT,
        });
        expect(await save({ consent: false })).toEqual({
            allergens: [],
            consent: AllergenConsent.None,
        });
        expect(await readProfile()).toMatchObject({
            allergens: null,
            allergens_consent_at: null,
            allergens_consent_text: null,
        });
    });

    it('asks consent for a moved list and keeps it until the answer', async () => {
        await people().changeProfile(customerId, { allergens: [allergenId] });
        const moved = await readOwnAllergens(shop.scope, customerId);
        expect(moved.consent).toBe(AllergenConsent.ToAsk);
        expect(moved.allergens).toHaveLength(1);
        const answered = await save({
            allergenIds: moved.allergens.map(({ id }) => id),
            consent: true,
            consentText: TEXT,
        });
        expect(answered).toEqual({
            allergens: moved.allergens,
            consent: AllergenConsent.Given,
        });
    });

    it('refuses a list without consent and gives a guest nothing', async () => {
        expect(
            SaveAllergensInput.safeParse({ allergenIds: [allergenId] }).success,
        ).toBe(false);
        expect(
            SaveAllergensInput.safeParse({
                allergenIds: [allergenId],
                consent: true,
                consentText: ' ',
            }).success,
        ).toBe(false);
        const response = await shop.ask('/store/shop/me/allergens');
        expect(response.status).toBe(401);
    });
});
