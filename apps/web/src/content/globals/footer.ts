import type { Field, GlobalConfig } from 'payload';

import { GLOBAL_ACCESS } from '~/content/access/global';
import { photo } from '~/content/fields/photo';
import { GLOBAL_VERSIONS } from '~/content/utilities/versions';

function switchField(
    name: string,
    label: string,
    description: string,
    startsOn: boolean,
): Field {
    return {
        admin: { description },
        defaultValue: startsOn,
        label,
        name,
        type: 'checkbox',
    };
}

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
            name: 'newsletterTitle',
            type: 'text',
        },
        {
            admin: { description: 'Staat onder de titel.', rows: 3 },
            label: 'Nieuwsbrief beschrijving',
            name: 'newsletterText',
            type: 'textarea',
        },
        switchField(
            'newsletterForm',
            'Nieuwsbriefformulier tonen',
            'Staat dit uit, dan zijn de titel, de beschrijving en het formulier weg.',
            true,
        ),
        {
            fields: [
                switchField(
                    'showLogo',
                    'Groot logo tonen',
                    'Het logo van de zaak, linksonder in de footer.',
                    false,
                ),
                switchField(
                    'showLogos',
                    'Logo’s van partners tonen',
                    'De logo’s die je hierboven kiest.',
                    true,
                ),
                switchField(
                    'showSocials',
                    'Social media tonen',
                    'De knoppen onder Volg ons.',
                    true,
                ),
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
