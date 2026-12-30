import type { GlobalConfig } from 'payload';

import { GLOBAL_ACCESS } from '~/content/access';
import { usualText } from '~/content/utilities/usual-text';
import { GLOBAL_VERSIONS } from '~/content/utilities/versions';

export const offersPage: GlobalConfig = {
    access: GLOBAL_ACCESS,
    admin: {
        description:
            'De pagina met alle aanbiedingen. De aanbiedingen zelf stel je in het dashboard in, bij een gerecht. Schrijf [winkel] of [plaats], dan vult de site de naam van de winkel of de plaats in. Laat je een tekst leeg, dan gebruikt de site de standaardtekst.',
    },
    fields: [
        {
            admin: {
                description:
                    'De grote kop bovenaan de pagina, en de titel in Google.',
            },
            defaultValue: usualText(({ pages }) => pages.offers.title),
            label: 'Titel',
            localized: true,
            name: 'title',
            type: 'text',
        },
        {
            admin: { description: 'Staat onder de titel.', rows: 3 },
            defaultValue: usualText(({ pages }) => pages.offers.text),
            label: 'Tekst',
            localized: true,
            name: 'text',
            type: 'textarea',
        },
        {
            admin: {
                description:
                    'Niet zichtbaar op de pagina. Google toont deze tekst onder de titel. Houd hem onder de 160 tekens.',
                rows: 3,
            },
            defaultValue: usualText(({ pages }) => pages.offers.googleText),
            label: 'Omschrijving voor Google',
            localized: true,
            name: 'googleText',
            type: 'textarea',
        },
    ],
    label: 'Aanbiedingenpagina',
    slug: 'offers-page',
    versions: GLOBAL_VERSIONS,
};
