import 'server-only';

import type { SearchPage } from '@minomarkt/shared/shapes/search';

import {
    mayBeFound,
    pageRecord,
    SEARCHED_COLLECTIONS,
} from '~/features/search/content/page-records';

import { fieldsOfBlock, PUBLISHED, readKept } from './read';

export async function readSearchPages(): Promise<SearchPage[]> {
    const lists = await readKept('search pages', [], (payload, words) =>
        Promise.all(
            SEARCHED_COLLECTIONS.map(async (collection) => {
                const { docs } = await payload.find({
                    ...words,
                    collection,
                    depth: 1,
                    draft: false,
                    pagination: false,
                    where: PUBLISHED,
                });
                return docs
                    .filter(mayBeFound)
                    .map((page) => pageRecord(collection, page, fieldsOfBlock));
            }),
        ),
    );
    return lists.flat();
}
