import {
    DEFAULT_LOCALE,
    isLocale,
    type Locale,
    LOCALES,
} from '@minomarkt/shared/values/locale';

const QUALITY = /;\s*q=([\d.]+)/;

interface Wish {
    readonly language: string;
    readonly quality: number;
}

function wishFrom(part: string): Wish {
    const [language = ''] = part.trim().toLowerCase().split(/[-;]/, 1);
    return { language, quality: Number(QUALITY.exec(part)?.[1] ?? 1) };
}

export function localeOfBrowser(accepted: string | null): Locale {
    const wishes = (accepted ?? '')
        .split(',')
        .map(wishFrom)
        .filter(({ quality }) => quality > 0)
        .toSorted((one, other) => other.quality - one.quality);
    for (const { language } of wishes) {
        const locale = LOCALES.find((candidate) => candidate === language);
        if (locale !== undefined) {
            return locale;
        }
    }
    return DEFAULT_LOCALE;
}

export function chosenLocale({
    accepted,
    kept,
}: {
    readonly accepted: string | null;
    readonly kept: string | undefined;
}): Locale {
    return isLocale(kept) ? kept : localeOfBrowser(accepted);
}
