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
    if (faults.length > 0) {
        throw new AggregateError(faults, 'Not every item was handled');
    }
    return items.length;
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

export async function mapInGroups<Item, Result>(
    items: readonly Item[],
    atOnce: number,
    work: (item: Item) => Promise<Result>,
): Promise<Awaited<Result>[]> {
    const results: Awaited<Result>[] = [];
    for (let start = 0; start < items.length; start += atOnce) {
        const group = items.slice(start, start + atOnce);
        results.push(...(await Promise.all(group.map((item) => work(item)))));
    }
    return results;
}

const READS_AT_ONCE = 4;

export type Turn = <Result>(work: () => Promise<Result>) => Promise<Result>;

export function takeTurns(atOnce = READS_AT_ONCE): Turn {
    const waiting: (() => void)[] = [];
    let busy = 0;
    return async (work) => {
        if (busy < atOnce) {
            busy += 1;
        } else {
            await new Promise<void>((resolve) => {
                waiting.push(resolve);
            });
        }
        try {
            return await work();
        } finally {
            const next = waiting.shift();
            if (next === undefined) {
                busy -= 1;
            } else {
                next();
            }
        }
    };
}
