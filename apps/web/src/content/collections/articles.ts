import type { CollectionConfig } from 'payload';

import { CONTENT_ACCESS } from '~/content/access';
import { nameAddress } from '~/content/fields/address';
import { photo } from '~/content/fields/photo';
import { richText } from '~/content/fields/rich-text';
import {
    followMove,
    MovedCollection,
    rememberLastAddress,
} from '~/content/hooks/moved-addresses';
import { blocksInText } from '~/content/lists/blocks';
import { VERSIONS_WITH_DRAFTS } from '~/content/utilities/versions';

export const articles: CollectionConfig = {
    access: CONTENT_ACCESS,
    admin: {
        defaultColumns: ['title', 'topic', 'date', '_status'],
        listSearchableFields: ['title', 'address'],
        useAsTitle: 'title',
    },
    defaultSort: '-date',
    fields: [
        {
            label: 'Titel',
            localized: true,
            name: 'title',
            required: true,
            type: 'text',
        },
        {
            admin: {
                description:
                    'Een of twee zinnen voor de lijst met artikelen en voor Google.',
            },
            label: 'Samenvatting',
            localized: true,
            name: 'summary',
            type: 'textarea',
        },
        richText({
            blocks: blocksInText,
            label: 'Tekst',
            name: 'text',
            required: true,
        }),
        photo(),
        nameAddress('title'),
        {
            admin: { position: 'sidebar' },
            label: 'Onderwerp',
            name: 'topic',
            relationTo: 'topics',
            type: 'relationship',
        },
        {
            admin: {
                date: {
                    displayFormat: 'd MMMM yyyy',
                    pickerAppearance: 'dayOnly',
                },
                description:
                    'Staat bij het artikel. De nieuwste staan bovenaan.',
                position: 'sidebar',
            },
            defaultValue: () => new Date().toISOString(),
            label: 'Datum',
            name: 'date',
            required: true,
            type: 'date',
        },
    ],
    hooks: {
        afterChange: [followMove(MovedCollection.Articles)],
        beforeChange: [rememberLastAddress(MovedCollection.Articles)],
    },
    labels: { plural: 'Artikelen', singular: 'Artikel' },
    slug: 'articles',
    versions: VERSIONS_WITH_DRAFTS,
};
