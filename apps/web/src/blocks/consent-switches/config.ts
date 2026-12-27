import type { Block } from 'payload';

export const consentSwitches: Block = {
    slug: 'consent-switches',
    fields: [
        {
            defaultValue: 'toestemming',
            label: 'Anker',
            name: 'anchor',
            type: 'text',
        },
    ],
    labels: { plural: 'Cookiekeuze', singular: 'Cookiekeuze' },
};
