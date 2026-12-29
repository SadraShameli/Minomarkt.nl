import { insideFolders } from '~/lib/inside-paths';
import { listQuestion } from '~/lib/list-question';
import { folders, routes } from '~/lib/routes';

import { isOwnPath } from './fixed-addresses';
import { PageReads } from './page-reads';
import type { AddressBook } from './types';

const ITEMS: ReadonlySet<string> = new Set([folders.dish, folders.package]);
const PLACES: ReadonlySet<string> = new Set([
    folders.allergen,
    folders.category,
    folders.diet,
    folders.ingredient,
    folders.tag,
]);
const LISTS: ReadonlySet<string> = new Set([routes.packages, routes.search]);

export interface InsideAddress {
    readonly path: string;
    readonly search: string;
}

interface AskedAddress extends InsideAddress {
    readonly isStaff: boolean;
}

function isBelowOneOf(parents: ReadonlySet<string>, path: string): boolean {
    const [, first = '', item = ''] = path.split('/', 3);
    return item !== '' && parents.has(`/${first}`);
}

export function isItem(path: string): boolean {
    return isBelowOneOf(ITEMS, path);
}

export function isPlace(path: string): boolean {
    return isBelowOneOf(PLACES, path);
}

function listPage(folder: string, path: string, search: string) {
    const question = encodeURIComponent(listQuestion(search));
    const asked = question === '' ? '' : `${insideFolders.list}/${question}`;
    return { path: `${asked}${folder}${path}`, search: '' };
}

function ownList({ path, search }: InsideAddress): InsideAddress | null {
    if (LISTS.has(path)) {
        return listPage('', path, search);
    }
    if (!isPlace(path)) {
        return null;
    }
    return listQuestion(search) === ''
        ? { path, search: '' }
        : listPage(insideFolders.place, path, search);
}

function readsAt(
    book: AddressBook | null,
    path: string,
): PageReads | null | undefined {
    const isKnown = book?.live.has(path) === true || book?.dutch.has(path);
    return book?.reads.get(path) ?? (isKnown ? null : undefined);
}

export function insideAddress(
    book: AddressBook | null,
    { isStaff, path, search }: AskedAddress,
): InsideAddress {
    if (isItem(path)) {
        return { path, search: '' };
    }
    const list = ownList({ path, search });
    if (list !== null) {
        return list;
    }
    const toVisit = { path: `${insideFolders.visit}${path}`, search };
    switch (readsAt(book, path)) {
        case undefined: {
            return { path, search };
        }
        case null: {
            return { path, search: isOwnPath(path) ? search : '' };
        }
        case PageReads.Articles: {
            return listPage(insideFolders.articles, path, search);
        }
        case PageReads.Order: {
            return listPage(insideFolders.order, path, search);
        }
        case PageReads.Staff: {
            return isStaff
                ? toVisit
                : { path: `${insideFolders.board}${path}`, search: '' };
        }
        case PageReads.Visitor: {
            return toVisit;
        }
    }
}
