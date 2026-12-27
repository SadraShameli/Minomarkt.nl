import { ProblemCode } from '@minomarkt/shared/problems';
import { AllergenConsent } from '@minomarkt/shared/shapes/own-dishes';
import { TermKind } from '@minomarkt/shared/values/catalogue';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { readVisitorLists } from '~/features/menu/actions';

const { readOwnAllergens, readSavedDishes, readSession } = vi.hoisted(() => ({
    readOwnAllergens: vi.fn(),
    readSavedDishes: vi.fn(),
    readSession: vi.fn(),
}));

vi.mock('~/features/search/server', () => ({ searchSite: vi.fn() }));
vi.mock('~/server/session', () => ({ readSession }));
vi.mock('~/server/shop', () => ({ readOwnAllergens, readSavedDishes }));

const GLUTEN = {
    address: 'gluten',
    id: 'gluten',
    kind: TermKind.Allergen,
    name: 'gluten',
    position: 1,
    text: '',
};

beforeEach(() => {
    readSession.mockResolvedValue('token');
    readSavedDishes.mockResolvedValue({ dishIds: ['pizza'] });
    readOwnAllergens.mockResolvedValue({
        allergens: [GLUTEN],
        consent: AllergenConsent.ToAsk,
    });
});

afterEach(() => {
    vi.resetAllMocks();
});

it('asks Medusa nothing for a guest', async () => {
    readSession.mockResolvedValue(null);
    await expect(readVisitorLists()).resolves.toBeNull();
    expect(readSavedDishes).not.toHaveBeenCalled();
    expect(readOwnAllergens).not.toHaveBeenCalled();
});

it('gives both lists, also while consent is still to be asked', async () => {
    await expect(readVisitorLists()).resolves.toEqual({
        allergens: [GLUTEN],
        savedDishIds: ['pizza'],
    });
});

it('sees an ended session as a guest', async () => {
    readOwnAllergens.mockResolvedValue({
        code: ProblemCode.NotAllowed,
        values: {},
    });
    await expect(readVisitorLists()).resolves.toBeNull();
});

it('gives one list when the other has no answer', async () => {
    readSavedDishes.mockResolvedValue({ code: ProblemCode.Busy, values: {} });
    await expect(readVisitorLists()).resolves.toEqual({
        allergens: [GLUTEN],
        savedDishIds: null,
    });
});
