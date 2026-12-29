import type { Locale } from '@minomarkt/shared/values/locale';

import {
    datedToday,
    Document,
    everyNode,
    type PageChange,
    PageOutcome,
} from './page-text';

export const COOKIE_WORDS: Readonly<
    Record<Locale, { readonly before: string; readonly after: string }>
> = {
    nl: {
        before: 'andere statistieken en marketing staan uit.',
        after: 'andere statistieken en marketing staan uit, behalve de meting van Cloudflare zonder cookies.',
    },
    en: {
        before: 'Other statistics and marketing are off.',
        after: 'Other statistics and marketing are off, except Cloudflare’s measurement without cookies.',
    },
    de: {
        before: 'andere Statistiken und Marketing sind aus.',
        after: 'andere Statistiken und Marketing sind aus, außer der Messung von Cloudflare ohne Cookies.',
    },
    tr: {
        before: 'diğer istatistikler ve pazarlama kapalıdır.',
        after: 'Cloudflare’in çerezsiz ölçümü dışındaki diğer istatistikler ve pazarlama kapalıdır.',
    },
    pl: {
        before: 'inne statystyki i marketing są wyłączone.',
        after: 'inne statystyki i marketing są wyłączone, z wyjątkiem pomiaru Cloudflare bez plików cookie.',
    },
    uk: {
        before: 'інша статистика та маркетинг вимкнені.',
        after: 'інша статистика та маркетинг вимкнені, крім вимірювання Cloudflare без cookie.',
    },
    ar: {
        before: 'والإحصاءات الأخرى والتسويق متوقفة.',
        after: 'والإحصاءات الأخرى والتسويق متوقفة، باستثناء قياس Cloudflare دون ملفات ارتباط.',
    },
    fa: {
        before: 'بقیه آمار و بازاریابی خاموش.',
        after: 'بقیه آمار و بازاریابی خاموش، به‌جز اندازه‌گیری بدون کوکی Cloudflare.',
    },
};

export function addCookieMeasuring(
    stored: unknown,
    locale: Locale,
    now: Date,
): PageChange {
    const { after, before } = COOKIE_WORDS[locale];
    const found = { isCorrected: false, isPresent: false };

    const edited = everyNode(stored, (node) => {
        if (typeof node.text !== 'string') {
            return node;
        }
        found.isPresent ||= node.text.includes(after);
        if (!node.text.includes(before)) {
            return node;
        }
        found.isCorrected = true;
        return { ...node, text: node.text.replace(before, after) };
    });
    const parsed = Document.safeParse(edited);
    if (found.isPresent) {
        return { outcome: PageOutcome.Present };
    }
    if (!parsed.success || !found.isCorrected) {
        return { outcome: PageOutcome.NoSection };
    }
    return datedToday(parsed.data, locale, now);
}
