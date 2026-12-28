import type { GroupField } from 'payload';

import { link } from './link';
import { part } from './part';
import { photo } from './photo';
import { questionChoice } from './question-choice';

export function questionsPart(): GroupField {
    return part({ label: 'Vragen en antwoorden', name: 'questions' }, [
        { label: 'Kop', localized: true, name: 'title', type: 'text' },
        {
            admin: { description: 'Staat onder de kop.', rows: 3 },
            label: 'Tekst',
            localized: true,
            name: 'text',
            type: 'textarea',
        },
        photo({
            description:
                'Staat naast de vragen. Leeg: de vragen staan naast de kop.',
        }),
        link({
            description: 'Staat onder de vragen. Leeg: er staat geen link.',
            name: 'button',
        }),
        ...questionChoice(),
    ]);
}
