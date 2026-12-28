import 'server-only';

import type { Id } from '@minomarkt/shared/shapes/basics';
import { cache } from 'react';
import * as z from 'zod';

import { recordFrom, type RecordView } from '~/server/content-parts';
import { textFrom, type TextView } from '~/server/content-view';

import { BY_HAND, fieldsOfBlock, Key, readLiveRows } from './read';

const QuestionRow = z.object({
    answer: z.unknown().optional(),
    group: z.unknown().optional(),
    id: Key,
    question: z.string(),
});

export interface QuestionView {
    readonly answer: TextView | null;
    readonly group: RecordView | null;
    readonly id: Id;
    readonly question: string;
}

export const readQuestions = cache(async (): Promise<QuestionView[]> => {
    const rows = await readLiveRows(
        { collection: 'questions', sort: BY_HAND },
        QuestionRow,
    );
    return Promise.all(
        rows.map(async ({ answer, group, id, question }) => ({
            answer: await textFrom(answer, fieldsOfBlock),
            group: recordFrom('question-groups', group),
            id,
            question,
        })),
    );
});
