import type { InferTypeOf, MedusaContainer } from '@medusajs/framework/types';
import { addDays, dayOf } from '@minomarkt/shared/dates';
import type { ReportBlock, ReportView } from '@minomarkt/shared/shapes/report';
import { z } from 'zod';

import { SYSTEM_MODULE } from '../../../modules/system/index.ts';
import type { SearchWord } from '../../../modules/system/models/search-word.ts';
import type { SystemService } from '../../../modules/system/service.ts';
import {
    buildReport,
    count,
    DateName,
    day,
    tableBlock,
    text,
    textBlock,
} from './view.ts';

const LONGEST_DAYS = 90;
const START_DAYS = 30;
const COLUMNS = ['Zoekwoord', 'Keer gezocht', 'Resultaten', 'Laatst gezocht'];

export const SearchWordsQuestion = z.object({
    days: z.coerce.number().int().min(1).max(LONGEST_DAYS).default(START_DAYS),
});
export type SearchWordsQuestion = z.infer<typeof SearchWordsQuestion>;

type Row = InferTypeOf<typeof SearchWord>;

interface SearchedWord {
    readonly lastDay: string;
    readonly results: number;
    readonly times: number;
    readonly words: string;
}

function addUp(rows: readonly Row[]): SearchedWord[] {
    const searched = new Map<string, SearchedWord>();
    for (const row of rows) {
        const words = row.words.toLowerCase();
        searched.set(words, {
            lastDay: row.day,
            results: row.results,
            times: (searched.get(words)?.times ?? 0) + row.times,
            words,
        });
    }
    return [...searched.values()].toSorted(
        (one, other) =>
            other.times - one.times ||
            one.words.localeCompare(other.words, 'nl'),
    );
}

function wordsBlock(
    title: string,
    searched: readonly SearchedWord[],
): ReportBlock {
    return tableBlock(
        title,
        COLUMNS,
        searched.map(({ lastDay, results, times, words }) => [
            text(words),
            count(times),
            count(results),
            day(lastDay),
        ]),
    );
}

export async function readSearchWords(
    scope: MedusaContainer,
    { days }: SearchWordsQuestion,
    now: Date = new Date(),
): Promise<ReportView> {
    const today = dayOf(now);
    const period = { from: addDays(today, 1 - days), to: today };
    const rows = await scope
        .resolve<SystemService>(SYSTEM_MODULE)
        .listSearchWords(
            { day: { $gte: period.from, $lte: period.to } },
            { order: { day: 'ASC', updated_at: 'ASC' } },
        );
    const searched = addUp(rows);
    return buildReport({
        blocks:
            searched.length === 0
                ? [
                      textBlock(
                          'Zoekwoorden',
                          'Er is in deze periode nog niets gezocht.',
                      ),
                  ]
                : [
                      wordsBlock('Meest gezocht', searched),
                      wordsBlock(
                          'Zonder resultaat',
                          searched.filter(({ results }) => results === 0),
                      ),
                  ],
        contents:
            'Woorden van de zoekpagina, zonder bezoeker. Resultaten van de laatste keer.',
        date: DateName.SearchDay,
        madeAt: now,
        period,
        title: 'Zoekwoorden',
    });
}
