import { searchPlugin } from '@payloadcms/plugin-search';
import type { SkipSyncFunction } from '@payloadcms/plugin-search/types';
import { type Field, flattenAllFields } from 'payload';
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

const Collection = z.enum(SEARCHED_COLLECTIONS);
const Changed = z.object({ id: z.number(), updatedAt: z.string() });

const WEIGHTS = { articles: 1.5, pages: 1 } as const;

const DUTCH_LABELS: Readonly<Record<string, string>> = {
    doc: 'Pagina of artikel',
    priority: 'Gewicht',
    title: 'Titel',
};

function inDutch(field: Field): readonly Field[] {
    const label = 'name' in field ? DUTCH_LABELS[field.name] : undefined;
    return label === undefined ? [] : [{ ...field, label } as Field];
}

function readOnly(name: string, label: string, type: 'text' | 'textarea') {
    return {
        admin: { readOnly: true },
        label,
        name,
        type,
    } satisfies Field;
}

async function readFieldsOf(): Promise<FieldsOf> {
    const { blocks } = await import('~/content/lists/made');
    return (slug) => {
        const block = blocks.find((one) => one.slug === slug);
        return (
            block && flattenAllFields({ cache: true, fields: block.fields })
        );
    };
}

const removeWhatIsClosed: SkipSyncFunction = async ({
    collectionSlug,
    doc,
    req,
}) => {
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
        admin: {
            defaultColumns: ['title', 'address', 'changedAt'],
            description:
                'Wat bezoekers vinden als ze zoeken. Dit gaat vanzelf: je hoeft hier niets te doen.',
        },
        fields: ({ defaultFields }) => [
            ...defaultFields.flatMap(inDutch),
            readOnly('address', 'Adres', 'text'),
            readOnly('summary', 'Korte tekst', 'textarea'),
            readOnly('text', 'Tekst', 'textarea'),
            readOnly('topic', 'Onderwerp', 'text'),
            readOnly('image', 'Foto', 'text'),
            {
                admin: { readOnly: true },
                label: 'Laatst gewijzigd',
                name: 'changedAt',
                type: 'date',
            },
        ],
        labels: { plural: 'Zoeklijst', singular: 'Zoekresultaat' },
    },
    skipSync: removeWhatIsClosed,
});
