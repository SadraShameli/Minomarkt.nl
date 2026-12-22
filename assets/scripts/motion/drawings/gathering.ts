import type { Drawing } from './drawing';

import { moveParts } from './parts';

const CLOCHE = [3, 4, 5, 6, 7];

export const gathering: Drawing = {
    hover: (svg) =>
        moveParts(
            svg,
            CLOCHE,
            [
                { easing: 'ease-in-out', translate: '0 0' },
                { offset: 0.35, translate: '8px -30px' },
                {
                    easing: 'ease-in-out',
                    offset: 0.55,
                    translate: '8px -30px',
                },
                { translate: '0 0' },
            ],
            { duration: 1400, easing: 'linear' },
        ),
};
