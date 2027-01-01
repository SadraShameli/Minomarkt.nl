import { captureError } from '@minomarkt/observability/logger';

const ITEMS_AT_ONCE = 250;

export async function findInGroups<Item>(
    items: readonly Item[],
    find: (group: readonly Item[]) => Promise<Item[]>,
): Promise<Item[]> {
    const found: Item[] = [];
    for (let start = 0; start < items.length; start += ITEMS_AT_ONCE) {
        const group = items.slice(start, start + ITEMS_AT_ONCE);
        try {
            found.push(...(await find(group)));
        } catch (error) {
            captureError(
                new Error('A group is checked one by one', { cause: error }),
                { tag: 'jobs' },
            );
            found.push(...group);
        }
    }
    return found;
}
