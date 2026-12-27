import { MenuBookAnswer } from '@minomarkt/shared/shapes/menu-book';

import { askSite } from '~/lib/ask-site';

import { MenuFault, throwMenuFault } from './menu-fault.ts';

async function askMenuBook(): Promise<unknown> {
    try {
        const answer = await askSite('/internal/menu-book');
        return await answer.json();
    } catch {
        return null;
    }
}

export async function readMenuBook(): Promise<MenuBookAnswer> {
    const book = MenuBookAnswer.safeParse(await askMenuBook());
    return book.success ? book.data : throwMenuFault(MenuFault.SiteSilent);
}
