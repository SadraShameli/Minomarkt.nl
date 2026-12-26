import type { Block } from 'payload';

import { anchor } from '~/content/fields/anchor';
import { forPages } from '~/content/page-fields';

export const welcomeOffer: Block = {
    slug: 'welcome-offer',
    fields: forPages('welcome-offer', [
        {
            admin: {
                description:
                    'De kop boven de voordelen. De korting zelf stel je in het dashboard in, onder Instellingen.',
            },
            defaultValue: 'Welkom bij Mino',
            label: 'Titel',
            name: 'title',
            type: 'text',
        },
        {
            admin: {
                description: 'Staat onder de kop. Leeg: er staat geen tekst.',
                rows: 3,
            },
            label: 'Tekst',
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
    ]),
    labels: { plural: 'Welkomstaanbieding', singular: 'Welkomstaanbieding' },
};
