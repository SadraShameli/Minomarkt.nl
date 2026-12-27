import type { CollectionConfig } from 'payload';

import { CONTENT_ACCESS } from '~/content/access/content';
import { blocksInText } from '~/content/blocks-in-text';
import { pageAddress } from '~/content/fields/address';
import { oldRecord } from '~/content/fields/old-record';
import { photo } from '~/content/fields/photo';
import { richText } from '~/content/fields/rich-text';
import {
    followMove,
    MovedCollection,
    rememberLastAddress,
} from '~/content/hooks/moved-addresses';
import { blocks } from '~/content/lists/blocks';
import { VERSIONS_WITH_DRAFTS } from '~/content/versions';

export const pages: CollectionConfig = {
    access: CONTENT_ACCESS,
    admin: {
        defaultColumns: ['title', 'address', '_status', 'updatedAt'],
        listSearchableFields: ['title', 'address'],
        useAsTitle: 'title',
    },
    fields: [
        { label: 'Titel', name: 'title', required: true, type: 'text' },
        richText({
            blocks: blocksInText,
            description:
                'Voor een pagina die vooral uit tekst bestaat, zoals het privacybeleid. Staat boven de blokken. Mag leeg blijven.',
            label: 'Tekst',
            name: 'text',
        }),
        {
            blocks,
            label: 'Blokken',
            labels: { plural: 'Blokken', singular: 'Blok' },
            name: 'blocks',
            type: 'blocks',
        },
        photo({
            description:
                'Bovenaan een gewone pagina, en bij het delen op social media.',
        }),
        pageAddress(),
        {
            admin: {
                autoComplete: 'off',
                description:
                    'Alleen wie dit wachtwoord weet kan de pagina lezen. Laat leeg voor een pagina die iedereen mag zien.',
                disableListColumn: true,
                disableListFilter: true,
                position: 'sidebar',
            },
            hooks: {
                beforeValidate: [
                    ({ value }): unknown =>
                        typeof value === 'string' ? value.trim() : value,
                ],
            },
            label: 'Wachtwoord',
            name: 'password',
            type: 'text',
        },
        oldRecord(),
    ],
    hooks: {
        afterChange: [followMove(MovedCollection.Pages)],
        beforeChange: [rememberLastAddress(MovedCollection.Pages)],
    },
    labels: { plural: "Pagina's", singular: 'Pagina' },
    orderable: true,
    slug: 'pages',
    versions: VERSIONS_WITH_DRAFTS,
};
