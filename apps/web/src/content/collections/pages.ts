import type { CollectionConfig } from 'payload';

import { CONTENT_ACCESS } from '~/content/access';
import { pageAddress } from '~/content/fields/address';
import { photo } from '~/content/fields/photo';
import { richText } from '~/content/fields/rich-text';
import {
    followMove,
    MovedCollection,
    rememberLastAddress,
} from '~/content/hooks/moved-addresses';
import { blocks, blocksInText } from '~/content/lists/blocks';
import { VERSIONS_WITH_DRAFTS } from '~/content/utilities/versions';

export const pages: CollectionConfig = {
    access: CONTENT_ACCESS,
    admin: {
        defaultColumns: ['title', 'address', '_status', 'updatedAt'],
        listSearchableFields: ['title', 'address'],
        useAsTitle: 'title',
    },
    fields: [
        {
            label: 'Titel',
            localized: true,
            name: 'title',
            required: true,
            type: 'text',
        },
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
                components: { Field: '/content/admin/page-lock#PageLock' },
                description:
                    'Alleen wie dit woord weet kan de pagina lezen. Laat leeg voor een pagina die iedereen mag zien. Vul hier nooit je eigen wachtwoord in.',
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
            label: 'Geheim woord',
            name: 'password',
            type: 'text',
        },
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
