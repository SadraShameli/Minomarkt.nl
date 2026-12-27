import type { GlobalConfig } from 'payload';

import { GLOBAL_ACCESS } from '~/content/access';
import { photo } from '~/content/fields/photo';
import { toggle } from '~/content/fields/toggle';
import { GLOBAL_VERSIONS } from '~/content/utilities/versions';

export const footer: GlobalConfig = {
    access: GLOBAL_ACCESS,
    admin: {
        description:
            'Het adres, de openingstijden, de contactgegevens en de links naar social media staan niet hier. Die pas je aan in het dashboard, onder Instellingen. De links staan bij Menu’s.',
    },
    fields: [
        {
            admin: {
                description:
                    'Staan bij Pakketpunt, in deze volgorde. Een logo dat nog niet gepubliceerd is, zie je niet op de site.',
            },
            hasMany: true,
            label: 'Logo’s',
            name: 'logos',
            relationTo: 'logos',
            type: 'relationship',
        },
        {
            admin: { description: 'De kop boven het aanmelden.' },
            label: 'Nieuwsbrief titel',
            localized: true,
            name: 'newsletterTitle',
            type: 'text',
        },
        {
            admin: { description: 'Staat onder de titel.', rows: 3 },
            label: 'Nieuwsbrief beschrijving',
            localized: true,
            name: 'newsletterText',
            type: 'textarea',
        },
        toggle({
            description:
                'Staat dit uit, dan zijn de titel, de beschrijving en het formulier weg.',
            label: 'Nieuwsbriefformulier tonen',
            name: 'newsletterForm',
        }),
        {
            fields: [
                toggle({
                    description:
                        'Het logo van de zaak, linksonder in de footer.',
                    label: 'Groot logo tonen',
                    name: 'showLogo',
                    startsOn: false,
                }),
                toggle({
                    description: 'De logo’s die je hierboven kiest.',
                    label: 'Logo’s van partners tonen',
                    name: 'showLogos',
                }),
                toggle({
                    description: 'De knoppen onder Volg ons.',
                    label: 'Social media tonen',
                    name: 'showSocials',
                }),
            ],
            label: 'Instellingen',
            name: 'settings',
            type: 'group',
        },
        photo({
            description:
                'Staat linksonder in de footer als Groot logo tonen aan staat. Leeg: het logo dat ook bovenaan de site staat.',
            label: 'Groot logo',
            name: 'largeLogo',
        }),
    ],
    label: 'Footer',
    slug: 'footer',
    versions: { ...GLOBAL_VERSIONS, drafts: true },
};
