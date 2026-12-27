import type { Block } from 'payload';

import { anchor } from '~/content/fields/anchor';
import { usualText } from '~/content/utilities/usual-text';

export const welcomeOffer: Block = {
    slug: 'welcome-offer',
    fields: [
        {
            admin: {
                description:
                    'De kop boven de voordelen. De korting zelf stel je in het dashboard in, onder Instellingen.',
            },
            defaultValue: usualText(({ pages }) => pages.usual.welcome),
            label: 'Titel',
            localized: true,
            name: 'title',
            type: 'text',
        },
        {
            admin: {
                description: 'Staat onder de kop. Leeg: er staat geen tekst.',
                rows: 3,
            },
            label: 'Tekst',
            localized: true,
            name: 'text',
            type: 'textarea',
        },
        {
            admin: {
                description:
                    'De lijst naast de kop, in deze volgorde. Geen voordelen: dit deel blijft weg.',
            },
            fields: [
                {
                    admin: { description: 'Eén regel in de lijst.' },
                    label: 'Voordeel',
                    localized: true,
                    name: 'text',
                    type: 'text',
                },
            ],
            label: 'Voordelen van direct bestellen',
            labels: { plural: 'Voordelen', singular: 'Voordeel' },
            name: 'benefits',
            type: 'array',
        },
        anchor(),
    ],
    labels: { plural: 'Welkomstaanbieding', singular: 'Welkomstaanbieding' },
};
