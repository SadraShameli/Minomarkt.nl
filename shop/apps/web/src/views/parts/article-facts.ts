import { dayOf } from '@minomarkt/shared/dates';
import type { Moment } from '@minomarkt/shared/shapes/basics';

import type { ArticleSummary, TextView } from '~/server/content';
import { plainText } from '~/server/content-view';

const WORDS_PER_MINUTE = 200;
const WORDS_ON_CARD = 24;
const CUT_OFF = '…';

function wordsOf(text: string): string[] {
    return text.split(/\s+/).filter(Boolean);
}

export function readingTime(text: TextView | null): string {
    const words = text === null ? 0 : wordsOf(plainText(text.root)).length;
    const minutes = Math.max(1, Math.ceil(words / WORDS_PER_MINUTE));
    return `${minutes} min lezen`;
}

export function shortText(summary: string): string {
    return summary.endsWith(CUT_OFF)
        ? `${wordsOf(summary.slice(0, -CUT_OFF.length)).slice(0, WORDS_ON_CARD).join(' ')}${CUT_OFF}`
        : summary;
}

export function changedOn({
    date,
    updatedAt,
}: Pick<ArticleSummary, 'date' | 'updatedAt'>): Moment | null {
    return dayOf(new Date(date)) === dayOf(new Date(updatedAt))
        ? null
        : updatedAt;
}
