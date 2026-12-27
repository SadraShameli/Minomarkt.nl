import { searchPlugin } from '@payloadcms/plugin-search';
import type { SearchPluginConfig } from '@payloadcms/plugin-search/types';
import { flattenAllFields } from 'payload';
import * as z from 'zod';

import { nobody } from '~/content/access/nobody';
import { ownerOnly } from '~/content/access/owner';
import {
    type FieldsOf,
    isPublished,
    mayBeFound,
    pageRecord,
    SEARCHED_COLLECTIONS,
} from '~/features/search/content/page-records';

type SkipSync = NonNullable<SearchPluginConfig['skipSync']>;

const Collection = z.enum(SEARCHED_COLLECTIONS);
const Changed = z.object({ id: z.number(), updatedAt: z.string() });

const WEIGHTS = { articles: 1.5, pages: 1 } as const;

async function readFieldsOf(): Promise<FieldsOf> {
    const { blocks } = await import('~/content/lists/blocks');
    return (slug) => {
        const block = blocks.find((one) => one.slug === slug);
        return block && flattenAllFields({ cache: true, fields: block.fields });
    };
}

const removeWhatIsClosed: SkipSync = async ({ collectionSlug, doc, req }) => {
    if (!isPublished(doc) || mayBeFound(doc)) {
        return false;
    }
    await req.payload.delete({
        collection: 'search',
        req,
        where: {
            'doc.relationTo': { equals: collectionSlug },
            'doc.value': { equals: Changed.parse(doc).id },
        },
    });
    return true;
};

export const search = searchPlugin({
    beforeSync: async ({ collectionSlug, originalDoc, req, searchDoc }) => {
        if (!isPublished(originalDoc)) {
            return searchDoc;
        }
        if (!mayBeFound(originalDoc)) {
            throw new Error('A closed page never enters the search.');
        }
        const collection = Collection.parse(collectionSlug);
        const { id, updatedAt } = Changed.parse(originalDoc);
        const { address, image, summary, text, title, topics } = pageRecord(
            collection,
            await req.payload.findByID({ collection, depth: 1, id, req }),
            await readFieldsOf(),
        );
        return {
            ...searchDoc,
            address,
            changedAt: updatedAt,
            image,
            summary,
            text,
            title,
            topic: topics.join(', '),
        };
    },
    collections: [...SEARCHED_COLLECTIONS],
    defaultPriorities: WEIGHTS,
    localize: false,
    searchOverrides: {
        access: {
            create: nobody,
            delete: ownerOnly,
            read: ownerOnly,
            update: ownerOnly,
        },
        admin: { hidden: true },
        fields: ({ defaultFields }) => [
            ...defaultFields,
            { name: 'address', type: 'text' },
            { name: 'summary', type: 'textarea' },
            { name: 'text', type: 'textarea' },
            { name: 'topic', type: 'text' },
            { name: 'image', type: 'text' },
            { name: 'changedAt', type: 'date' },
        ],
    },
    skipSync: removeWhatIsClosed,
});
