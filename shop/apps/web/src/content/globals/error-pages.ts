import type { GlobalConfig } from 'payload';

import { GLOBAL_ACCESS } from '~/content/access/global';
import { GLOBAL_VERSIONS } from '~/content/versions';

export const errorPages: GlobalConfig = {
    access: GLOBAL_ACCESS,
    admin: {
        description:
            'De pagina die mensen zien als een adres niet bestaat, met de tekening waar je punten uit pakt.',
    },
    fields: [
        {
            admin: { description: 'De grote kop onder de tekening.' },
            defaultValue: 'Deze pagina is op',
            label: 'Titel van de 404-pagina',
            name: 'notFoundTitle',
            required: true,
            type: 'text',
        },
        {
            admin: { description: 'Staat onder de titel.', rows: 3 },
            defaultValue:
                'Deze pagina bestaat niet of is verhuisd. Zoek een gerecht of kies een categorie.',
            label: 'Tekst van de 404-pagina',
            name: 'notFoundText',
            required: true,
            type: 'textarea',
        },
    ],
    label: 'Foutpagina',
    slug: 'error-pages',
    versions: GLOBAL_VERSIONS,
};
