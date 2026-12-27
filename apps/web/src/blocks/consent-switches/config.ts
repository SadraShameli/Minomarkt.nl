import type { Block } from 'payload';

import { forPages } from '~/content/page-fields';

export const consentSwitches: Block = {
    slug: 'consent-switches',
    fields: forPages('consent-switches', [
        {
            defaultValue: 'toestemming',
            label: 'Anker',
            name: 'anchor',
            type: 'text',
        },
    ]),
    labels: { plural: 'Cookiekeuze', singular: 'Cookiekeuze' },
};
