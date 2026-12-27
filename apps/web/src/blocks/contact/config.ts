import type { Block } from 'payload';

import { button } from '~/content/fields/button';
import { link } from '~/content/fields/link';
import { part } from '~/content/fields/part';
import { questionsPart } from '~/content/fields/questions-part';
import { richText } from '~/content/fields/rich-text';
import { PageAnchor } from '~/content/utilities/page-anchors';

export const contact: Block = {
    slug: 'contact',
    fields: [
        {
            admin: { description: 'De grote kop bovenaan de pagina.' },
            label: 'Kop',
            localized: true,
            name: 'title',
            required: true,
            type: 'text',
        },
        {
            admin: { description: 'Staat onder de kop.', rows: 3 },
            label: 'Tekst',
            localized: true,
            name: 'text',
            type: 'textarea',
        },
        {
            admin: {
                description:
                    'Staat op het vak met het telefoonnummer. Leeg: Bel ons.',
            },
            label: 'Tekst bij het telefoonnummer',
            localized: true,
            name: 'phoneText',
            type: 'text',
        },
        button({
            description:
                'Staat onder de vakken met telefoon, WhatsApp, e-mail en route. Leeg: er staat geen knop.',
            label: 'Andere knop',
        }),
        {
            admin: {
                description:
                    'Niet zichtbaar. Schermlezers lezen deze kop voor bij de vakken met telefoon, WhatsApp, e-mail en route.',
            },
            label: 'Kop voor schermlezers',
            localized: true,
            name: 'optionsTitle',
            type: 'text',
        },
        part(
            {
                description: `De tijden zelf staan in het dashboard onder Instellingen. Een link naar #${PageAnchor.Visit} springt hierheen.`,
                label: 'Openingstijden en kaart',
                name: 'visit',
            },
            [
                { label: 'Kop', localized: true, name: 'title', type: 'text' },
                richText({
                    description: 'Staat onder de kop.',
                    label: 'Tekst',
                    name: 'text',
                }),
                {
                    defaultValue: true,
                    label: 'Openingstijden tonen',
                    name: 'showHours',
                    type: 'checkbox',
                },
                {
                    defaultValue: true,
                    label: 'Kaart tonen',
                    name: 'showMap',
                    type: 'checkbox',
                },
            ],
        ),
        part(
            {
                description:
                    'Het adres, de telefoon, de e-mail en het KvK-nummer. Die staan in het dashboard onder Instellingen.',
                label: 'Bedrijfsgegevens',
                name: 'details',
            },
            [
                link({
                    description:
                        'Staat naast de gegevens. Leeg: er staat geen link.',
                    name: 'button',
                }),
            ],
        ),
        part(
            {
                description: `Een link naar #${PageAnchor.ContactForm} springt hierheen.`,
                label: 'Berichtformulier',
                name: 'form',
            },
            [
                { label: 'Kop', localized: true, name: 'title', type: 'text' },
                {
                    admin: { description: 'Staat onder de kop.', rows: 3 },
                    label: 'Tekst',
                    localized: true,
                    name: 'text',
                    type: 'textarea',
                },
            ],
        ),
        questionsPart(),
    ],
    labels: { plural: 'Contactpagina', singular: 'Contactpagina' },
};
