import {
    type MenuBookAnswer,
    MenuBookState,
} from '@minomarkt/shared/shapes/menu-book';
import { connection } from 'next/server';

import { MENU_BOOK, menuSettings } from '~/blocks/menu-book/menu-settings';
import { readPageLinks } from '~/server/content/page-links';
import { readPageById } from '~/server/content/pages';
import { blocksOnPage } from '~/views/anchors';

async function readMenuBook(): Promise<MenuBookAnswer> {
    const { menu: record } = await readPageLinks();
    const page = record === null ? null : await readPageById(record.id);
    if (page === null || page.needsPassword) {
        return { state: MenuBookState.NoPage };
    }
    const [book, another] = blocksOnPage(page).filter(
        ({ blockType }) => blockType === MENU_BOOK,
    );
    if (book === undefined) {
        return { state: MenuBookState.NoBlock };
    }
    if (another !== undefined) {
        return { state: MenuBookState.SeveralBlocks };
    }
    const { categories } = menuSettings(book);
    return {
        address: page.address,
        categories: (categories ?? []).map(({ categoryId, dishIds }) => ({
            categoryId,
            dishIds: [...dishIds],
        })),
        state: MenuBookState.Ready,
        title: page.title,
    };
}

export async function GET(): Promise<Response> {
    await connection();
    return Response.json(await readMenuBook(), {
        headers: { 'cache-control': 'no-store' },
    });
}
