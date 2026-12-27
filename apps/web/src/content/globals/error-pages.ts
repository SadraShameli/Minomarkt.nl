import type { GlobalConfig } from 'payload';

import { GLOBAL_ACCESS } from '~/content/access';
import { USUAL_NOT_FOUND } from '~/content/utilities/error-page-texts';
import { GLOBAL_VERSIONS } from '~/content/utilities/versions';

export const errorPages: GlobalConfig = {
    access: GLOBAL_ACCESS,
    admin: {
        description:
            'De pagina die mensen zien als een adres niet bestaat, met de tekening waar je punten uit pakt.',
    },
    fields: [
        {
            admin: { description: 'De grote kop onder de tekening.' },
            defaultValue: USUAL_NOT_FOUND.title,
            label: 'Titel van de 404-pagina',
            localized: true,
            name: 'notFoundTitle',
            required: true,
            type: 'text',
        },
        {
            admin: { description: 'Staat onder de titel.', rows: 3 },
            defaultValue: USUAL_NOT_FOUND.text,
            label: 'Tekst van de 404-pagina',
            localized: true,
            name: 'notFoundText',
            required: true,
            type: 'textarea',
        },
    ],
    label: 'Foutpagina',
    slug: 'error-pages',
    versions: GLOBAL_VERSIONS,
};
