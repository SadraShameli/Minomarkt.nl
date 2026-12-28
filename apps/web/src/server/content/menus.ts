import 'server-only';

import { cache } from 'react';
import * as z from 'zod';

import { MenuPlace } from '~/content/collections/menus';
import type { PhotoView } from '~/content/utilities/photo-from-media';
import { CacheName } from '~/server/cache-names';
import { photoOf } from '~/server/content-parts';
import { linkFrom, type LinkView } from '~/server/content-view';

import { readLiveRows, Rows, Tick, Words } from './read';

const MenuLinkRow = z.object({
    atBottom: Tick,
    photo: z.unknown().optional(),
});

const MenuItemRow = z.object({
    children: Rows,
    overviewText: Words,
    showMenuSections: Tick,
    showPackages: Tick,
});

const MenuRow = z.object({ items: Rows, place: z.enum(MenuPlace) });

export interface MenuLinkView {
    readonly atBottom: boolean;
    readonly link: LinkView;
    readonly photo: PhotoView | null;
}

export interface MenuItemView extends Omit<MenuLinkView, 'atBottom'> {
    readonly children: readonly MenuLinkView[];
    readonly overviewText: string;
    readonly showMenuSections: boolean;
    readonly showPackages: boolean;
}

export type MenusView = Readonly<Record<MenuPlace, readonly MenuItemView[]>>;

async function menuLinkOf(row: unknown): Promise<MenuLinkView | null> {
    const link = await linkFrom(row);
    if (link === null) {
        return null;
    }
    const { atBottom, photo } = MenuLinkRow.parse(row);
    return { atBottom, link, photo: photoOf(photo) };
}

async function menuItemOf(row: unknown): Promise<MenuItemView | null> {
    const item = await menuLinkOf(row);
    if (item === null) {
        return null;
    }
    const { children, ...shown } = MenuItemRow.parse(row);
    const links = await Promise.all(children.map(menuLinkOf));
    return {
        ...shown,
        children: links.filter((link) => link !== null),
        link: item.link,
        photo: item.photo,
    };
}

export const readMenus = cache(async (): Promise<MenusView> => {
    const menus = await readLiveRows({ collection: 'menus' }, MenuRow, [
        CacheName.Menus,
    ]);
    const itemsOf = async (place: MenuPlace) => {
        const rows = menus.find((menu) => menu.place === place)?.items ?? [];
        const items = await Promise.all(rows.map(menuItemOf));
        return items.filter((item) => item !== null);
    };
    const [main, footer, legal] = await Promise.all([
        itemsOf(MenuPlace.Main),
        itemsOf(MenuPlace.Footer),
        itemsOf(MenuPlace.Legal),
    ]);
    return { footer, legal, main };
});
