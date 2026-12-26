import type { TextField } from 'payload';

import { ANCHOR } from '~/content/page-field-rules';

export function anchor(): TextField {
    return {
        admin: {
            description:
                'De naam van deze plek op de pagina. Een link naar # met deze naam springt hierheen, bijvoorbeeld #bezoek.',
        },
        label: 'Anker',
        name: ANCHOR,
        type: 'text',
    };
}
