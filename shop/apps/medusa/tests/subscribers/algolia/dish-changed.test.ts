import type { SubscriberArgs } from '@medusajs/framework';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import listener, {
    config,
} from '../../../src/subscribers/algolia/dish-changed.ts';

const { followDishes } = vi.hoisted(() => ({ followDishes: vi.fn() }));

vi.mock(
    '../../../src/workflows/search/fill-list.ts',
    async (importOriginal) => ({
        ...(await importOriginal<object>()),
        followDishes,
    }),
);

const UPSERT = { action: 'upsert', documents: [{ id: 'dish_a' }] };
const GONE = { action: 'delete', filters: { id: ['dish_b'] } };
const search = {
    deleteDocuments: vi.fn(),
    listIndexes: vi.fn(),
    upsertDocuments: vi.fn(),
};
const error = vi.fn();
const scope = {
    resolve: (name: string) => (name === 'logger' ? { error } : search),
};

function hold(states: Readonly<Record<string, string>>): void {
    search.listIndexes.mockResolvedValue(
        Object.entries(states).map(([name, status]) => ({ name, status })),
    );
}

function hear(): Promise<void> {
    return listener({
        container: scope,
        event: {
            data: { categoryIds: [], dishIds: ['dish_a'], packageIds: [] },
            name: 'shop.dish.changed',
        },
        pluginOptions: {},
    } as unknown as SubscriberArgs);
}

beforeEach(() => {
    vi.resetAllMocks();
    followDishes.mockResolvedValue([UPSERT, GONE]);
});

describe('a changed dish', () => {
    it('is sent to both lists', async () => {
        hold({ dishes: 'ready', site: 'ready' });
        await hear();
        for (const index of ['site', 'dishes']) {
            expect(search.upsertDocuments).toHaveBeenCalledWith({
                documents: UPSERT.documents,
                index,
            });
            expect(search.deleteDocuments).toHaveBeenCalledWith({
                filters: GONE.filters,
                index,
            });
        }
        expect(followDishes).toHaveBeenCalledTimes(1);
    });

    it('passes by a list that was never filled, without a fault', async () => {
        hold({ dishes: 'ready', site: 'pending' });
        await expect(hear()).resolves.toBeUndefined();
        expect(search.upsertDocuments).toHaveBeenCalledExactlyOnceWith({
            documents: UPSERT.documents,
            index: 'dishes',
        });
        expect(error).not.toHaveBeenCalled();
    });

    it('still reaches a list whose last turn failed', async () => {
        hold({ dishes: 'pending', site: 'error' });
        await hear();
        expect(search.upsertDocuments).toHaveBeenCalledTimes(1);
    });

    it('reads no menu while there is no list at all', async () => {
        hold({ dishes: 'pending', site: 'pending' });
        await hear();
        expect(followDishes).not.toHaveBeenCalled();
    });

    it('is heard by name', () => {
        expect(config).toEqual({ event: ['shop.dish.changed'] });
    });
});
