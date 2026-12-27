import { type MenuItem, menus } from '@minomarkt/infra/start-data/data/pages';

import { NO_REFRESH } from '~/content/hooks/refresh';

import { type Finder, makeFinder, orSkip } from './finder';
import { findOne, load } from './tools';
import { targetValues } from './values';

type Link = Pick<MenuItem, 'text' | 'to'>;

function linkOf({ text, to }: Link, finder: Finder) {
    return orSkip(`menulink ${text}`, async () => ({
        ...(await targetValues(to, finder)),
        text,
    }));
}

async function itemOf(item: MenuItem, finder: Finder) {
    const link = await linkOf(item, finder);
    if (link === null) {
        return [];
    }
    const children = [];
    for (const child of item.items) {
        const below = await linkOf(child, finder);
        children.push(...(below === null ? [] : [below]));
    }
    const bottom = item.bottomLink && (await linkOf(item.bottomLink, finder));
    return [
        {
            ...link,
            children: [
                ...children,
                ...(bottom ? [{ ...bottom, atBottom: true }] : []),
            ],
            overviewText: item.overviewText,
            photo: item.photo && (await finder.record('media', item.photo)),
            showMenuSections: item.showsMenuSections,
            showPackages: item.showsPackages,
        },
    ];
}

function countLinks(items: unknown): number {
    return Array.isArray(items)
        ? items.reduce<number>(
              (count, item: { readonly children?: unknown }) =>
                  count + 1 + countLinks(item.children),
              0,
          )
        : 0;
}

await load(async (payload) => {
    const finder = await makeFinder(payload);
    for (const { items, place } of menus) {
        const rows = [];
        for (const item of items) {
            rows.push(...(await itemOf(item, finder)));
        }
        const known = await findOne(payload, 'menus', {
            place: { equals: place },
        });
        const settings = {
            collection: 'menus',
            context: NO_REFRESH,
            data: { _status: 'published', items: rows, place },
            depth: 0,
        } as const;
        if (known === undefined) {
            await payload.create(settings);
        } else if (countLinks(known.items) < countLinks(rows)) {
            await payload.update({ ...settings, id: known.id });
        }
    }
});
