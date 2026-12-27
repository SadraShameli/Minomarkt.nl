import { expect, it } from 'vitest';

import { mapInGroups, takeTurns } from '~/lib/do-each';

it('works on a group at a time and keeps the order', async () => {
    let busy = 0;
    let busiest = 0;
    const found = await mapInGroups([5, 1, 4, 2, 3], 2, async (item) => {
        busy += 1;
        busiest = Math.max(busiest, busy);
        await new Promise((resolve) => setTimeout(resolve, item));
        busy -= 1;
        return item * 10;
    });
    expect(found).toEqual([50, 10, 40, 20, 30]);
    expect(busiest).toBe(2);
});

it('gives nothing for nothing', async () => {
    expect(await mapInGroups([], 5, async () => 1)).toEqual([]);
});

it('starts no next group after a fault', async () => {
    const seen: number[] = [];
    const work = mapInGroups([1, 2, 3], 2, async (item) => {
        seen.push(item);
        throw new Error('Invented fault');
    });
    await expect(work).rejects.toThrow('Invented fault');
    expect(seen).toEqual([1, 2]);
});

it('lets works of different places share one limit', async () => {
    let busy = 0;
    let busiest = 0;
    const turn = takeTurns(2);
    const work = async (value: number): Promise<number> => {
        busy += 1;
        busiest = Math.max(busiest, busy);
        await new Promise((resolve) => setTimeout(resolve, value));
        busy -= 1;
        return value;
    };
    const inner = async (): Promise<number> =>
        (await turn(() => work(3))) + (await turn(() => work(1)));
    expect(
        await Promise.all([inner(), turn(() => work(2)), inner()]),
    ).toEqual([4, 2, 4]);
    expect(busiest).toBe(2);
});

it('gives the turn on after a fault', async () => {
    const turn = takeTurns(1);
    const failing = turn(async () => {
        throw new Error('Invented fault');
    });
    const next = turn(async () => 'done');
    await expect(failing).rejects.toThrow('Invented fault');
    expect(await next).toBe('done');
});
