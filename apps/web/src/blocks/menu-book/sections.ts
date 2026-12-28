import 'server-only';

import { isProblem } from '@minomarkt/shared/shapes/answers';
import { getLocale } from 'next-intl/server';

import { type MenuSectionPlace, menuSections } from '~/features/menu/card';
import type { ContentBlock } from '~/server/content-view';
import { readPageLinks } from '~/server/content/page-links';
import { type OpenPage, readPageById } from '~/server/content/pages';
import { readMenu } from '~/server/shop';
import { blocksOnPage } from '~/views/anchors';

import { MENU_BOOK, menuSettings } from './menu-settings';

export function menuBookOf(
    page: Pick<OpenPage, 'blocks' | 'text'>,
): ContentBlock | null {
    const [book, another] = blocksOnPage(page).filter(
        ({ blockType }) => blockType === MENU_BOOK,
    );
    return book !== undefined && another === undefined ? book : null;
}

export async function readMenuSections(): Promise<MenuSectionPlace[]> {
    const { menu: record } = await readPageLinks();
    const [page, menu, locale] = await Promise.all([
        record === null ? null : readPageById(record.id),
        readMenu(),
        getLocale(),
    ]);
    if (page === null || page.needsPassword || isProblem(menu)) {
        return [];
    }
    const book = menuBookOf(page);
    return book === null
        ? []
        : menuSections(menu, menuSettings(book), page.address, locale);
}
