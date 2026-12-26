import * as z from 'zod';

import { EntranceEffect } from '~/components/motion/effects';
import { Enter } from '~/components/motion/enter';
import {
    AccordionContent,
    AccordionItem,
    AccordionTrigger,
    Accordion as Folds,
} from '~/components/ui/accordion';
import { unbroken } from '~/lib/unbroken';
import { actionsOf } from '~/views/parts/actions';
import { LinkValue, Words } from '~/views/parts/block-values';
import { Section } from '~/views/parts/section';
import { SiteText } from '~/views/parts/site-text';
import type { BlockProps } from '~/views/types';

import { questionsOf, type ShownQuestion } from './questions-of';

const Values = z.object({ button: LinkValue, text: Words, title: Words });

export function QuestionList({
    questions,
}: {
    readonly questions: readonly ShownQuestion[];
}) {
    return (
        <Folds>
            {questions.map(({ answer, id, question }) => (
                <Enter
                    effect={EntranceEffect.Row}
                    key={id}
                    render={<AccordionItem value={id} />}
                >
                    <AccordionTrigger>{unbroken(question)}</AccordionTrigger>
                    <AccordionContent>
                        <SiteText className="typeset-answer" text={answer} />
                    </AccordionContent>
                </Enter>
            ))}
        </Folds>
    );
}

export async function Accordion({ block }: BlockProps) {
    const questions = await questionsOf(block);
    if (questions.length === 0) {
        return null;
    }
    const { button, text, title } = Values.parse(block);

    return (
        <Section actions={actionsOf([button])} text={text} title={title}>
            <QuestionList questions={questions} />
        </Section>
    );
}
