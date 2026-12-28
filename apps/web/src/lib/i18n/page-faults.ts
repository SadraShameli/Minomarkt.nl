import { DEFAULT_LOCALE, type Locale } from '@minomarkt/shared/values/locale';

import type { Messages } from './messages';
import { faults as dutch } from './messages/nl/faults';

type PageFaults = { readonly locale: Locale } & Messages['faults'];

let ofPage: PageFaults = { ...dutch, locale: DEFAULT_LOCALE };

export function holdPageFaults(faults: PageFaults): void {
    ofPage = faults;
}

export function pageFaults(): PageFaults {
    return ofPage;
}
