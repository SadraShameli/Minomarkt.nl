import * as z from 'zod';

import type { ContentValues, TextView } from '~/server/content-view';
import { type QuestionView, readQuestions } from '~/server/content/questions';
import { RecordValue, TextValue, Words } from '~/views/parts/block-values';
import { isFilled } from '~/views/parts/is-filled';

export interface ShownQuestion {
    readonly answer: TextView;
    readonly id: string;
    readonly question: string;
}

const QuestionsBlock = z.object({
    chooseQuestions: z.boolean().nullish(),
    groups: z.array(RecordValue),
    items: z.array(
        z.object({ answer: TextValue, id: z.string(), question: Words }),
    ),
    questions: z.array(RecordValue),
    useQuestions: z.boolean().nullish(),
});

function withAnswer({
    answer,
    id,
    question,
}: Pick<QuestionView, 'answer' | 'id' | 'question'>): ShownQuestion[] {
    return isFilled(answer) && question !== ''
        ? [{ answer, id, question }]
        : [];
}

export async function questionsOf(
    block: ContentValues,
): Promise<ShownQuestion[]> {
    const { chooseQuestions, groups, items, questions, useQuestions } =
        QuestionsBlock.parse(block);
    if (useQuestions === false) {
        return items.flatMap(withAnswer);
    }
    const all = await readQuestions();
    if (chooseQuestions === true) {
        return questions
            .flatMap(({ id }) => all.find((one) => one.id === id) ?? [])
            .flatMap(withAnswer);
    }
    const chosenGroups = groups.map(({ id }) => id);
    return all
        .filter(
            ({ group }) =>
                chosenGroups.length === 0 ||
                (group !== null && chosenGroups.includes(group.id)),
        )
        .flatMap(withAnswer);
}
