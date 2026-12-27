import { type MenuItem, menus } from '@minomarkt/infra/start-data/data/pages';

import { type Finder, makeFinder } from './finder';
import { ensure, load } from './tools';
import { targetValues } from './values';

type Link = Pick<MenuItem, 'text' | 'to'>;

async function linkOf({ text, to }: Link, finder: Finder) {
    return { ...(await targetValues(to, finder)), text };
}

async function itemOf(item: MenuItem, finder: Finder) {
    const children = [];
    for (const child of item.items) {
        children.push(await linkOf(child, finder));
    }
    if (item.bottomLink) {
        children.push({
            ...(await linkOf(item.bottomLink, finder)),
            atBottom: true,
        });
    }
    return {
        ...(await linkOf(item, finder)),
        children,
        overviewText: item.overviewText,
        photo: item.photo && (await finder.record('media', item.photo)),
        showMenuSections: item.showsMenuSections,
        showPackages: item.showsPackages,
    };
}

await load(async (payload) => {
    const finder = await makeFinder(payload);
    for (const { items, place } of menus) {
        const rows = [];
        for (const item of items) {
            rows.push(await itemOf(item, finder));
        }
        await ensure(
            payload,
            'menus',
            { place: { equals: place } },
            { _status: 'published', items: rows, place },
        );
    }
});
