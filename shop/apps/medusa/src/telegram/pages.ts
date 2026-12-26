import { PAGE_SIZE, type PageOf } from './screen.ts';

interface Stored<Item> {
    readonly items: readonly Item[];
    readonly total: number;
}

export async function readPage<Item>(
    wanted: number,
    perRead: number,
    read: (page: number) => Promise<Stored<Item>>,
): Promise<PageOf<Item> & { readonly count: number }> {
    const start = (Math.max(1, wanted) - 1) * PAGE_SIZE;
    const firstRead = Math.floor(start / perRead) + 1;
    const lastRead = Math.floor((start + PAGE_SIZE - 1) / perRead) + 1;
    const first = await read(firstRead);
    const second =
        lastRead > firstRead && first.total > firstRead * perRead
            ? await read(lastRead)
            : null;
    const skip = start - (firstRead - 1) * perRead;
    const { total: count } = first;
    const total = Math.max(1, Math.ceil(count / PAGE_SIZE));
    if (wanted > total) {
        return readPage(total, perRead, read);
    }
    return {
        count,
        items: [...first.items, ...(second?.items ?? [])].slice(
            skip,
            skip + PAGE_SIZE,
        ),
        page: Math.max(1, wanted),
        total,
    };
}
