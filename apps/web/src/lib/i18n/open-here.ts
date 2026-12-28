import { localizedPath } from '@minomarkt/shared/locale-path';

import { documentLocale } from './document-locale';

export function openHere(address: string, isReplaced = false): void {
    const place = localizedPath(address, documentLocale());
    if (isReplaced) {
        window.history.replaceState(null, '', place);
    } else {
        window.history.pushState(null, '', place);
    }
}
