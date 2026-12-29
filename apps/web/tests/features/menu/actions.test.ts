import { ProblemCode } from '@minomarkt/shared/problems';
import { TermKind } from '@minomarkt/shared/values/catalogue';
import { AllergenConsent } from '@minomarkt/shared/values/people';
import { answerAsShop } from '@minomarkt/web/tests/server/answer-as-shop';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { submitSavedDish } from '~/features/menu/actions';
import { readVisitor } from '~/features/menu/read-visitor';

const {
    readCustomer,
    readOwnAllergens,
    readSavedDishes,
    readSession,
    saveDish,
} = vi.hoisted(() => ({
    readCustomer: vi.fn(),
    readOwnAllergens: vi.fn(),
    readSavedDishes: vi.fn(),
    readSession: vi.fn(),
    saveDish: vi.fn(),
}));

vi.mock('~/server/session', () => ({ readSession }));
vi.mock('~/server/shop', () => ({
    readCustomer,
    readOwnAllergens,
    readSavedDishes,
    saveDish,
}));

const GLUTEN = {
    address: 'gluten',
    id: 'gluten',
    kind: TermKind.Allergen,
    name: 'gluten',
    position: 1,
    text: '',
};

const OWN = { allergens: [GLUTEN], consent: AllergenConsent.ToAsk };
const GUEST = { allergens: null, customerId: null, savedDishIds: null };

beforeEach(() => {
    readSession.mockResolvedValue('token');
    readCustomer.mockResolvedValue({ customer: { id: 'cus_1' } });
    readSavedDishes.mockResolvedValue({ dishIds: ['pizza'] });
    readOwnAllergens.mockResolvedValue(OWN);
});

afterEach(() => {
    vi.resetAllMocks();
});

it('asks Medusa nothing for a guest', async () => {
    readSession.mockResolvedValue(null);
    await expect(readVisitor()).resolves.toEqual(GUEST);
    expect(readSavedDishes).not.toHaveBeenCalled();
    expect(readOwnAllergens).not.toHaveBeenCalled();
});

it('gives both lists, also while consent is still to be asked', async () => {
    await expect(readVisitor()).resolves.toEqual({
        allergens: OWN,
        customerId: 'cus_1',
        savedDishIds: ['pizza'],
    });
});

it('sees an ended session as a guest', async () => {
    readOwnAllergens.mockResolvedValue({
        code: ProblemCode.NotAllowed,
        values: {},
    });
    await expect(readVisitor()).resolves.toEqual(GUEST);
});

it('gives one list when the other has no answer', async () => {
    readSavedDishes.mockResolvedValue({ code: ProblemCode.Busy, values: {} });
    await expect(readVisitor()).resolves.toEqual({
        allergens: OWN,
        customerId: 'cus_1',
        savedDishIds: null,
    });
});

it('does not guess whose lists they are', async () => {
    readCustomer.mockResolvedValue({ code: ProblemCode.Busy, values: {} });
    await expect(readVisitor()).resolves.toMatchObject({
        code: ProblemCode.Busy,
    });
});

it('saves a dish only for the customer of the page', async () => {
    const wish = { dishId: 'pizza', position: null, saved: true };
    const saved = { dishIds: ['pizza'] };
    saveDish.mockImplementation(answerAsShop('cus_1', saved));
    await expect(submitSavedDish(wish, 'cus_2')).resolves.toMatchObject({
        code: ProblemCode.ChangedMeanwhile,
    });
    saveDish.mockClear();
    await expect(submitSavedDish(wish, 'cus_1')).resolves.toEqual(saved);
    expect(saveDish).toHaveBeenCalledExactlyOnceWith(wish);
});
