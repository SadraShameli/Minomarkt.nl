import { describe, expect, it } from 'vitest';

import { CONNECTIONS } from '~/database-pool';
import { doEachTogether, mapTogether, settleTogether } from '~/lib/do-each';

const MANY = Array.from({ length: CONNECTIONS * 2 }, (_, index) => index);

const later = (moment: number) =>
    new Promise((resolve) => {
        setTimeout(resolve, moment);
    });

describe('items that are handled together', () => {
    it('keep their order and leave connections for others', async () => {
        let busy = 0;
        let busiest = 0;
        const found = await mapTogether(MANY, async (item) => {
            busy += 1;
            busiest = Math.max(busiest, busy);
            await later(item % 3);
            busy -= 1;
            return item * 10;
        });
        expect(found).toEqual(MANY.map((item) => item * 10));
        expect(busiest).toBe(CONNECTIONS / 2);
    });

    it('give nothing for nothing', async () => {
        expect(await mapTogether([], async () => 1)).toEqual([]);
    });

    it('start no next one after a fault', async () => {
        const seen: number[] = [];
        const work = mapTogether(MANY, async (item) => {
            seen.push(item);
            await later(1);
            throw new Error('Invented fault');
        });
        await expect(work).rejects.toThrow('Invented fault');
        await later(5);
        expect(seen).toHaveLength(CONNECTIONS / 2);
    });

    it('are all tried when a fault may not stop the others', async () => {
        const fault = new Error('Invented fault');
        const work = async (item: number) => {
            if (item === 1) {
                throw fault;
            }
            return item;
        };
        expect(await settleTogether([1, 2, 3], work)).toEqual({
            faults: [fault],
            results: [2, 3],
        });
        await expect(doEachTogether([1, 2, 3], work)).rejects.toMatchObject({
            errors: [fault],
        });
        expect(await doEachTogether([2, 3], work)).toBe(2);
    });
});
