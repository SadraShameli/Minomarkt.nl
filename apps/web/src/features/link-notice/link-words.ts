import type { Translator } from '~/lib/i18n/translator';

export interface LinkWords {
    readonly contact: string;
    readonly tooMany: string;
}

export function linkWords(t: Translator<'pages'>): LinkWords {
    return { contact: t('link.contact'), tooMany: t('link.tooMany') };
}
