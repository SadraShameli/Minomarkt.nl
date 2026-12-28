import { localizedPath } from '@minomarkt/shared/locale-path';

import { noteLeaving } from '~/lib/page-leaving';

import { documentLocale } from './document-locale';

function fadePage(): void {
    noteLeaving();
    document.documentElement.dataset.pageLeaving = '';
}

export function openOutside(address: string): void {
    fadePage();
    window.location.assign(address);
}

export function openAddress(address: string): void {
    openOutside(localizedPath(address, documentLocale()));
}

export function replaceAddress(address: string): void {
    fadePage();
    window.location.replace(localizedPath(address, documentLocale()));
}
