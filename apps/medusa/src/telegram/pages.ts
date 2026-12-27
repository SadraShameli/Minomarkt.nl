import { PAGE_SIZE, type PageOf } from './screen';

interface Stored<Item> {
    readonly items: readonly Item[];
    readonly total: number;
}

async function readOnce<Item>(
    wanted: number,
    perRead: number,
    read: (page: number) => Promise<Stored<Item>>,
): Promise<PageOf<Item> & { readonly count: number }> {
    const start = (Math.max(1, wanted) - 1) * PAGE_SIZE;
    const firstRead = Math.floor(start / perRead) + 1;
    const lastRead = Math.floor((start + PAGE_SIZE - 1) / perRead) + 1;
    const [first, second] = await Promise.all([
        read(firstRead),
        lastRead > firstRead ? read(lastRead) : null,
    ]);
    const skip = start - (firstRead - 1) * perRead;
    const { total: count } = first;
    const total = Math.max(1, Math.ceil(count / PAGE_SIZE));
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

export async function readPage<Item>(
    wanted: number,
    perRead: number,
    read: (page: number) => Promise<Stored<Item>>,
): Promise<PageOf<Item> & { readonly count: number }> {
    let found = await readOnce(wanted, perRead, read);
    while (found.page > found.total) {
        found = await readOnce(found.total, perRead, read);
    }
    return found;
}
