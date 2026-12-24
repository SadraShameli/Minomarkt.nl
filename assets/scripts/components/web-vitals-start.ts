import { ConsentKind, isRefused, onChoiceSaved } from '~/scripts/utils';

import { whenQuiet } from './when-quiet';

function measure(): void {
    if (!isRefused(ConsentKind.Statistics)) {
        void import('./web-vitals');
    }
}

whenQuiet(measure);
onChoiceSaved(measure);
