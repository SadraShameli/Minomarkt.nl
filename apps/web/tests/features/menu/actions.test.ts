import { ProblemCode } from '@minomarkt/shared/problems';
import { TermKind } from '@minomarkt/shared/values/catalogue';
import { AllergenConsent } from '@minomarkt/shared/values/people';
import { answerAsShop } from '@minomarkt/web/tests/server/answer-as-shop';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { submitSavedDish } from '~/features/menu/actions';
import { readVisitor } from '~/features/menu/read-visitor';

const { readSession, readSignedInVisitor, saveDish } = vi.hoisted(() => ({
    readSession: vi.fn(),
    readSignedInVisitor: vi.fn(),
    saveDish: vi.fn(),
}));

vi.mock('~/server/session', () => ({ readSession }));
vi.mock('~/server/shop', () => ({ readSignedInVisitor, saveDish }));

const GLUTEN = {
    address: 'gluten',
    id: 'gluten',
    kind: TermKind.Allergen,
    name: 'gluten',
    position: 1,
    text: '',
};

const VISITOR = {
    allergens: { allergens: [GLUTEN], consent: AllergenConsent.ToAsk },
    customerId: 'cus_1',
    savedDishIds: ['pizza'],
};
const GUEST = { allergens: null, customerId: null, savedDishIds: null };

beforeEach(() => {
    readSession.mockResolvedValue('token');
    readSignedInVisitor.mockResolvedValue(VISITOR);
});

afterEach(() => {
    vi.resetAllMocks();
});

it('asks Medusa nothing for a guest', async () => {
    readSession.mockResolvedValue(null);
    await expect(readVisitor()).resolves.toEqual(GUEST);
    expect(readSignedInVisitor).not.toHaveBeenCalled();
});

it('asks for the person and both lists at once', async () => {
    await expect(readVisitor()).resolves.toEqual(VISITOR);
    expect(readSignedInVisitor).toHaveBeenCalledOnce();
});

it('sees an ended session as a guest', async () => {
    readSignedInVisitor.mockResolvedValue({
        code: ProblemCode.NotAllowed,
        values: {},
    });
    await expect(readVisitor()).resolves.toEqual(GUEST);
});

it('does not guess whose lists they are', async () => {
    readSignedInVisitor.mockResolvedValue({
        code: ProblemCode.Busy,
        values: {},
    });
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
