import { describe, expect, it } from 'vitest';

import { CONNECTIONS } from '~/database-pool';
import {
    allInOrder,
    doEachTogether,
    mapTogether,
    readAhead,
    settleTogether,
} from '~/lib/do-each';

const MANY = Array.from({ length: CONNECTIONS * 2 }, (_, index) => index);

const later = (moment: number) =>
    new Promise((resolve) => {
        setTimeout(resolve, moment);
    });

describe('readings that are started together', () => {
    const refuse = async (moment: number, text: string): Promise<never> => {
        await later(moment);
        throw new Error(text);
    };

    it('give the first refusal of the list, not the fastest one', async () => {
        await expect(
            allInOrder([refuse(3, 'gone'), refuse(0, 'changed')]),
        ).rejects.toThrow('gone');
        expect(await allInOrder([1, Promise.resolve('two')])).toEqual([
            1,
            'two',
        ]);
    });

    it('may be refused before somebody waits for them', async () => {
        const reading = readAhead(refuse(0, 'gone'));
        await later(3);
        await expect(reading).rejects.toThrow('gone');
        expect(await readAhead(Promise.resolve(1))).toBe(1);
    });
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
