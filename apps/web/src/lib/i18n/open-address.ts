import { localizedPath } from '@minomarkt/shared/locale-path';

import { noteLeaving } from '~/lib/page-leaving';

import { documentLocale } from './document-locale';

export function openOutside(address: string): void {
    noteLeaving();
    window.location.assign(address);
}

export function openAddress(address: string): void {
    openOutside(localizedPath(address, documentLocale()));
}

export function replaceAddress(address: string): void {
    noteLeaving();
    window.location.replace(localizedPath(address, documentLocale()));
}
