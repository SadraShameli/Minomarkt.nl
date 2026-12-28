import { CONNECTIONS } from '~/database-pool';

const AT_ONCE = CONNECTIONS / 2;

function requireNone(faults: readonly unknown[]): void {
    if (faults.length > 0) {
        throw new AggregateError(faults, 'Not every item was handled');
    }
}

export async function doEach<Item>(
    items: readonly Item[],
    work: (item: Item) => Promise<unknown>,
): Promise<number> {
    const faults: unknown[] = [];
    for (const item of items) {
        try {
            await work(item);
        } catch (error) {
            faults.push(error);
        }
    }
    requireNone(faults);
    return items.length;
}

export function readAhead<Result>(reading: Promise<Result>): Promise<Result> {
    reading.catch(() => undefined);
    return reading;
}

export async function allInOrder<Works extends readonly unknown[]>(
    works: readonly [...Works],
): Promise<{ -readonly [Place in keyof Works]: Awaited<Works[Place]> }> {
    await Promise.allSettled(works);
    return Promise.all(works);
}

export async function doTogether<Name extends string>(
    parts: Readonly<Record<Name, () => Promise<unknown>>>,
): Promise<Readonly<Record<string, unknown>>> {
    const names = Object.keys(parts) as Name[];
    const done = await Promise.allSettled(names.map((name) => parts[name]()));
    const faults = done.flatMap((part): unknown[] =>
        part.status === 'rejected' ? [part.reason] : [],
    );
    if (faults.length > 0) {
        throw new AggregateError(faults, 'Not every part of the job was done');
    }
    return Object.fromEntries<unknown>(
        names.map((name, index) => {
            const part = done[index];
            return [name, part?.status === 'fulfilled' ? part.value : null];
        }),
    );
}

export async function mapTogether<Item, Result>(
    items: readonly Item[],
    work: (item: Item) => Promise<Result>,
): Promise<Result[]> {
    const waiting = [...items.entries()];
    const results: Result[] = [];
    const takeTurns = async (): Promise<void> => {
        for (
            let next = waiting.shift();
            next !== undefined;
            next = waiting.shift()
        ) {
            const [index, item] = next;
            try {
                results[index] = await work(item);
            } catch (error) {
                waiting.length = 0;
                throw error;
            }
        }
    };
    await Promise.all(Array.from({ length: AT_ONCE }, takeTurns));
    return results;
}

export async function settleTogether<Item, Result>(
    items: readonly Item[],
    work: (item: Item) => Promise<Result>,
): Promise<{ readonly faults: unknown[]; readonly results: Result[] }> {
    const faults: unknown[] = [];
    const results = await mapTogether(items, async (item) => {
        try {
            return [await work(item)];
        } catch (error) {
            faults.push(error);
            return [];
        }
    });
    return { faults, results: results.flat() };
}

export async function doEachTogether<Item>(
    items: readonly Item[],
    work: (item: Item) => Promise<unknown>,
): Promise<number> {
    const { faults } = await settleTogether(items, work);
    requireNone(faults);
    return items.length;
}
