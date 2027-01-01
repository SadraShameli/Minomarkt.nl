import type {
    AuthenticatedMedusaRequest,
    MedusaResponse,
} from '@medusajs/framework/http';
import { AllergenConsent } from '@minomarkt/shared/values/people';
import { beforeEach, expect, it, vi } from 'vitest';

import { GET } from '~/api/store/shop/me/visitor/route';

const { readOwnAllergens, readSavedDishes, requireCustomer } = vi.hoisted(
    () => ({
        readOwnAllergens: vi.fn(),
        readSavedDishes: vi.fn(),
        requireCustomer: vi.fn(),
    }),
);

vi.mock('@minomarkt/observability/logger', () => ({ captureError: vi.fn() }));
vi.mock('~/api/store/shop/visitor', () => ({ languageOf: () => 'nl' }));
vi.mock('~/modules/people/access/require-customer', () => ({
    requireCustomer,
}));
vi.mock('~/workflows/menu/save-allergens', () => ({
    allergensInLanguage: async (
        _scope: unknown,
        _language: unknown,
        own: unknown,
    ) => own,
    readOwnAllergens,
}));
vi.mock('~/workflows/menu/save-dish-for-customer', () => ({
    readSavedDishes,
}));

const OWN = { allergens: [], consent: AllergenConsent.None };
const SCOPE = {};

function ask() {
    const response = { json: vi.fn(), set: vi.fn().mockReturnThis() };
    return {
        answered: GET(
            { scope: SCOPE } as unknown as AuthenticatedMedusaRequest,
            response as unknown as MedusaResponse,
        ),
        response,
    };
}

beforeEach(() => {
    vi.resetAllMocks();
    readOwnAllergens.mockResolvedValue(OWN);
    readSavedDishes.mockResolvedValue({ dishIds: ['pizza'] });
});

it('gives the person of the session and both lists', async () => {
    requireCustomer.mockResolvedValue({ customerId: 'cus_1', email: null });
    const { answered, response } = ask();
    await answered;
    expect(response.json).toHaveBeenCalledWith({
        allergens: OWN,
        customerId: 'cus_1',
        savedDishIds: ['pizza'],
    });
    expect(response.set).toHaveBeenCalledWith('cache-control', 'no-store');
    expect(readOwnAllergens).toHaveBeenCalledWith(SCOPE, 'cus_1');
    expect(readSavedDishes).toHaveBeenCalledWith(SCOPE, 'cus_1');
});

it('keeps the allergens when the saved dishes give no answer', async () => {
    requireCustomer.mockResolvedValue({ customerId: 'cus_1', email: null });
    readSavedDishes.mockRejectedValue(new Error('no answer'));
    const { answered, response } = ask();
    await answered;
    expect(response.json).toHaveBeenCalledWith({
        allergens: OWN,
        customerId: 'cus_1',
        savedDishIds: null,
    });
});

it('keeps the saved dishes when the allergens give no answer', async () => {
    requireCustomer.mockResolvedValue({ customerId: 'cus_1', email: null });
    readOwnAllergens.mockRejectedValue(new Error('no answer'));
    const { answered, response } = ask();
    await answered;
    expect(response.json).toHaveBeenCalledWith({
        allergens: null,
        customerId: 'cus_1',
        savedDishIds: ['pizza'],
    });
});

it('reads nothing of a session that has ended', async () => {
    requireCustomer.mockRejectedValue(new Error('ended'));
    await expect(ask().answered).rejects.toThrow('ended');
    expect(readOwnAllergens).not.toHaveBeenCalled();
    expect(readSavedDishes).not.toHaveBeenCalled();
});
