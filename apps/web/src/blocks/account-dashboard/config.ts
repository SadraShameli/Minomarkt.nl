import type { Block } from 'payload';

import { anchor } from '~/content/fields/anchor';

export const accountDashboard: Block = {
    slug: 'account-dashboard',
    fields: [
        {
            admin: {
                description:
                    'De kop boven het inloggen. Leeg: er staat "Mijn account". Wie is ingelogd, ziet hier een begroeting met de eigen naam.',
            },
            label: 'Titel',
            localized: true,
            name: 'heading',
            type: 'text',
        },
        {
            admin: {
                description:
                    'Staat onder de kop, bij het inloggen en in het overzicht. Leeg: er staat geen tekst.',
                rows: 2,
            },
            label: 'Introtekst',
            localized: true,
            name: 'intro',
            type: 'textarea',
        },
        anchor(),
    ],
    labels: { plural: 'Accountpagina', singular: 'Accountpagina' },
};
