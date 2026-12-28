import type { MedusaContainer } from '@medusajs/framework/types';
import {
    DishAvailability,
    PriceRule,
} from '@minomarkt/shared/values/catalogue';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { readMenuNow } from '~/workflows/menu/read-menu-now';

const { forNobody, readStoredNow, readStoredPackages } = vi.hoisted(() => ({
    forNobody: vi.fn(),
    readStoredNow: vi.fn(),
    readStoredPackages: vi.fn(),
}));

vi.mock('@minomarkt/observability/caller', () => ({ forNobody }));
vi.mock('~/workflows/menu/stored-catalogue', () => ({
    readStoredNow,
    readStoredPackages,
}));
vi.mock('~/workflows/menu/read-catalogue', () => ({
    assembleNow: (stored: object) => stored,
}));

const PRICE = { priceCents: 500, requiredCents: 0 };
const DISH = {
    ...PRICE,
    availability: DishAvailability.Available,
    choiceGroups: [{ choices: [], id: 'sauce' }],
    offer: null,
    preorder: null,
    priceFrom: false,
    stock: null,
};
const BOX = {
    ...PRICE,
    available: true,
    dishesCents: 500,
    id: 'box',
    price: { rule: PriceRule.Sum },
    savingCents: 0,
    unavailableDishIds: [],
};
const STORED = { dishes: [{ ...DISH, id: 'soup' }], packages: [BOX] };
const scope = {} as unknown as MedusaContainer;

beforeEach(() => {
    vi.resetAllMocks();
    forNobody.mockImplementation((work: () => unknown) => work());
    readStoredPackages.mockResolvedValue({});
    readStoredNow.mockResolvedValue(STORED);
});

describe('the list of now', () => {
    it('has every dish and package, without choices', async () => {
        const { dishes, packages } = await readMenuNow(scope);
        const { choiceGroups: _, ...card } = DISH;
        expect(dishes).toEqual([{ ...card, id: 'soup' }]);
        expect(packages).toEqual([BOX]);
        expect(readStoredNow).toHaveBeenCalledWith(scope, expect.any(Date));
    });

    it('is read once for questions at the same moment', async () => {
        const stored = Promise.withResolvers<object>();
        readStoredNow.mockReturnValue(stored.promise);
        const answers = [readMenuNow(scope), readMenuNow(scope)];
        stored.resolve(STORED);
        const [one, other] = await Promise.all(answers);
        expect(one).toBe(other);
        expect(forNobody).toHaveBeenCalledOnce();
        expect(readStoredNow).toHaveBeenCalledOnce();
    });

    it('is read again by the next question', async () => {
        await readMenuNow(scope);
        await readMenuNow(scope);
        expect(readStoredNow).toHaveBeenCalledTimes(2);
    });

    it('fails for everybody who shared it, and not after that', async () => {
        const broken = new Error('No database');
        readStoredNow.mockRejectedValueOnce(broken);
        const answers = [readMenuNow(scope), readMenuNow(scope)];
        for (const answer of await Promise.allSettled(answers)) {
            expect(answer).toEqual({ reason: broken, status: 'rejected' });
        }
        await expect(readMenuNow(scope)).resolves.toMatchObject({
            packages: [BOX],
        });
        expect(readStoredNow).toHaveBeenCalledTimes(2);
    });
});
