import { localizedPath } from '@minomarkt/shared/locale-path';

import { documentLocale } from './document-locale';

export function openAddress(address: string): void {
    window.location.assign(localizedPath(address, documentLocale()));
}

export function replaceAddress(address: string): void {
    window.location.replace(localizedPath(address, documentLocale()));
}
