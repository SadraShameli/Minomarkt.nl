import type { GlobalConfig } from 'payload';

import { GLOBAL_ACCESS } from '~/content/access/global';
import { photo } from '~/content/fields/photo';
import { GLOBAL_VERSIONS } from '~/content/utilities/versions';

export const site: GlobalConfig = {
    access: GLOBAL_ACCESS,
    admin: {
        description:
            'Het logo en de foto van de zaak staan niet hier. Die pas je aan in het dashboard, onder Instellingen.',
    },
    fields: [
        photo({
            description:
                'Het kleine plaatje in het tabblad van de browser. Kies een vierkante afbeelding van minstens 512 bij 512 pixels.',
            label: 'Icoon van de site',
            name: 'icon',
        }),
        photo({
            description:
                'Dit plaatje zien mensen als iemand een pagina zonder eigen foto deelt. Het beste formaat is 1200 bij 630 pixels.',
            label: 'Standaardplaatje voor social media',
            name: 'socialPhoto',
        }),
    ],
    label: 'Site',
    slug: 'site',
    versions: GLOBAL_VERSIONS,
};
