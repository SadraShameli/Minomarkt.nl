import type { MedusaContainer } from '@medusajs/framework/types';
import {
    DishAvailability,
    PriceRule,
} from '@minomarkt/shared/values/catalogue';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { readPresent } from '~/workflows/menu/read-present';

const { forNobody, readMenuVersion, readStoredNow, readStoredPackages } =
    vi.hoisted(() => ({
        forNobody: vi.fn(),
        readMenuVersion: vi.fn(),
        readStoredNow: vi.fn(),
        readStoredPackages: vi.fn(),
    }));

vi.mock('@minomarkt/observability/caller', () => ({ forNobody }));
vi.mock('~/workflows/menu/menu-version', () => ({ readMenuVersion }));
vi.mock('~/workflows/menu/stored-catalogue', () => ({
    readStoredNow,
    readStoredPackages,
}));
vi.mock('~/workflows/menu/read-catalogue', () => ({
    assembleNow: (stored: object) => stored,
}));

const NOW = new Date('2027-01-05T12:00:00.000Z');
const SOON = new Date('2027-01-05T12:00:01.000Z');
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
const STORED = {
    choices: [],
    details: [],
    dishChoices: [],
    dishes: [{ ...DISH, id: 'soup' }],
    packages: [BOX],
    priceRows: new Map(),
    prices: new Map(),
};
const scope = {} as unknown as MedusaContainer;

let versions = 0;

function change(): void {
    versions += 1;
    readMenuVersion.mockResolvedValue(`version_${versions}`);
}

beforeEach(() => {
    vi.resetAllMocks();
    vi.useFakeTimers({ now: NOW });
    forNobody.mockImplementation((work: () => unknown) => work());
    readStoredPackages.mockResolvedValue({});
    readStoredNow.mockResolvedValue(STORED);
    change();
});

afterEach(() => {
    vi.useRealTimers();
});

describe('the menu of now', () => {
    it('has a list without choices and items with them', async () => {
        const { items, menu } = await readPresent(scope);
        const { choiceGroups: _, ...card } = DISH;
        expect(menu.dishes).toEqual([{ ...card, id: 'soup' }]);
        expect(items.dishes).toEqual(STORED.dishes);
        expect(menu.packages).toEqual([BOX]);
    });

    it('is kept while the database stays the same', async () => {
        const first = await readPresent(scope);
        expect(await readPresent(scope)).toBe(first);
        expect(readMenuVersion).toHaveBeenCalledTimes(2);
        expect(readStoredNow).toHaveBeenCalledOnce();
    });

    it('is read again after a change', async () => {
        await readPresent(scope);
        change();
        await readPresent(scope);
        expect(readStoredNow).toHaveBeenCalledTimes(2);
    });

    it('is read again at the moment the clock changes it', async () => {
        const choices = [{ off_until: SOON }];
        readStoredNow.mockResolvedValue({ ...STORED, choices });
        await readPresent(scope);
        vi.setSystemTime(SOON.getTime() - 1);
        await readPresent(scope);
        expect(readStoredNow).toHaveBeenCalledOnce();
        vi.setSystemTime(SOON);
        await readPresent(scope);
        expect(readStoredNow).toHaveBeenCalledTimes(2);
    });

    it('shares a reading of the same version, and no older one', async () => {
        const slow = Promise.withResolvers<object>();
        readStoredNow.mockReturnValueOnce(slow.promise);
        const before = [readPresent(scope), readPresent(scope)];
        await vi.waitFor(() => expect(readStoredNow).toHaveBeenCalledOnce());
        change();
        readStoredNow.mockResolvedValueOnce({ ...STORED, dishes: [] });
        expect((await readPresent(scope)).menu.dishes).toEqual([]);
        slow.resolve(STORED);
        const [one, other] = await Promise.all(before);
        expect(one).toBe(other);
        expect(readStoredNow).toHaveBeenCalledTimes(2);
        expect((await readPresent(scope)).menu.dishes).toEqual([]);
        expect(forNobody).toHaveBeenCalledTimes(2);
    });

    it('fails for everybody who shared it, and not after that', async () => {
        const broken = new Error('No database');
        readStoredNow.mockRejectedValueOnce(broken);
        const answers = [readPresent(scope), readPresent(scope)];
        for (const answer of await Promise.allSettled(answers)) {
            expect(answer).toEqual({ reason: broken, status: 'rejected' });
        }
        await expect(readPresent(scope)).resolves.toMatchObject({
            menu: { packages: [BOX] },
        });
    });

    it('is never given without knowing the version', async () => {
        await readPresent(scope);
        readMenuVersion.mockRejectedValue(new Error('No database'));
        await expect(readPresent(scope)).rejects.toThrow('No database');
    });
});
