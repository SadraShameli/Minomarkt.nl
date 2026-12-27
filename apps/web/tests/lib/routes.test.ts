import { globSync } from 'node:fs';
import path from 'node:path';

import { DEFAULT_LOCALE, type Locale } from '@minomarkt/shared/values/locale';
import { SOURCE_FOLDER } from '@minomarkt/web/tests/folders';
import { describe, expect, it } from 'vitest';

import { MISSING_PAGE } from '~/lib/missing-page';
import { isUnder } from '~/lib/paths';
import { apiRoutes, folders, routes } from '~/lib/routes';

const APP = path.join(SOURCE_FOLDER, 'app');
const PART = 'invented';
const CHANGING: ReadonlySet<string> = new Set([PART, DEFAULT_LOCALE]);

const FOR_EVERY_ADDRESS = new Set(['[...path]', '[...missing]', '[...slug]']);
const WITHOUT_OWN_FILE = new Set([
    '/winkelmandje',
    '/api/media/file',
    `/api/media/file/${PART}`,
    '/sitemap.xml',
]);

const {
    allergen,
    category,
    diet,
    dish,
    ingredient,
    package: deal,
    tag,
    ...others
} = routes;
const PLACED = [allergen, category, diet, dish, ingredient, deal, tag].map(
    (addressOf) => withoutEnd(addressOf({ address: PART })),
);

type Address =
    string | ((first: string, second: Locale, third: string) => string);

interface Addresses {
    readonly [name: string]: Address | Addresses;
}

const files = globSync('**/{page,route}.{ts,tsx}', { cwd: APP })
    .map((file) =>
        path
            .dirname(file)
            .split(path.sep)
            .filter((part) => part !== '.' && !/^\(.*\)$/.test(part)),
    )
    .map((parts) => (parts[0] === '[locale]' ? parts.slice(1) : parts))
    .filter((parts) => !FOR_EVERY_ADDRESS.has(parts.at(-1) ?? ''))
    .map((parts) => `/${parts.join('/')}`);

function withoutEnd(address: string): string {
    return address.replace(/\?.*$/, '').replace(/(?<=.)\/$/, '');
}

function addressesIn(list: Addresses): string[] {
    return Object.values(list).flatMap((entry) => {
        if (typeof entry === 'object') {
            return addressesIn(entry);
        }
        return withoutEnd(
            typeof entry === 'string'
                ? entry
                : entry(PART, DEFAULT_LOCALE, PART),
        );
    });
}

function belongsTo(address: string, file: string): boolean {
    const asked = address.split('/');
    const known = file.split('/');
    return (
        asked.length === known.length &&
        known.every((part, place) =>
            part.startsWith('[')
                ? CHANGING.has(asked[place] ?? '')
                : asked[place] === part,
        )
    );
}

describe('the fixed addresses', () => {
    it.each(
        [...PLACED, ...addressesIn(others), ...addressesIn(apiRoutes)].filter(
            (address) => !WITHOUT_OWN_FILE.has(address),
        ),
    )('has a page or a route for %s', (address) => {
        expect(files.some((file) => belongsTo(address, file))).toBe(true);
    });

    it.each(
        Object.values(folders).filter(
            (folder) => !WITHOUT_OWN_FILE.has(folder),
        ),
    )('has a page or a route in the folder %s', (folder) => {
        expect(files.some((file) => isUnder(file, folder))).toBe(true);
    });

    it('has a page of its own for what is not there', () => {
        expect(files).toContain(withoutEnd(MISSING_PAGE));
    });

    it('encodes a changing part where the page expects it', () => {
        expect(routes.category({ address: 'eten/pizza' })).toBe(
            '/categorie/eten/pizza/',
        );
        expect(routes.checkout.receipt('a/b')).toBe(
            '/afrekenen/bestelling-ontvangen/a%2Fb/bon/',
        );
        expect(apiRoutes.dishWindow('a/b')).toBe('/api/menu/dishes/a%2Fb');
    });
});
