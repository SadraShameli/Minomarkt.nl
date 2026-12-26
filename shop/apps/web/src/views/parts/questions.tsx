import * as z from 'zod';

import { QuestionList } from '~/blocks/accordion/accordion';
import {
    questionsOf,
    type ShownQuestion,
} from '~/blocks/accordion/questions-of';
import { EntranceEffect } from '~/components/motion/effects';
import { Enter } from '~/components/motion/enter';
import { ArrowLink } from '~/components/page/arrow-link';
import type { PageAction } from '~/components/page/page-actions';
import { Panel, type PanelTone } from '~/components/page/panels';
import { Photo } from '~/components/photo/photo';
import { cn } from '~/lib/utils';
import type { ContentBlock } from '~/server/content';
import type { PhotoView } from '~/server/photo';

import { actionOf } from './actions';
import { LinkValue, PhotoValue, Words } from './block-values';
import { PanelText } from './panel-text';
import { PanelTitle } from './panel-title';

const Values = z.object({
    button: LinkValue,
    photo: PhotoValue,
    text: Words,
    title: Words,
});

export interface PageQuestions {
    readonly link: PageAction | null;
    readonly photo: PhotoView | null;
    readonly questions: readonly ShownQuestion[];
    readonly text: string;
    readonly title: string;
}

export async function readPageQuestions(
    block: ContentBlock | null,
): Promise<PageQuestions | null> {
    const questions = block === null ? [] : await questionsOf(block);
    if (block === null || questions.length === 0) {
        return null;
    }
    const { button, photo, text, title } = Values.parse(block);
    return { link: actionOf(button), photo, questions, text, title };
}

export const QuestionsLook = {
    Catering: 'catering',
    Contact: 'contact',
} as const;

export type QuestionsLook = (typeof QuestionsLook)[keyof typeof QuestionsLook];

interface PhotoLook {
    readonly content?: string;
    readonly frame: string;
    readonly image?: string;
    readonly link?: string;
    readonly list: string;
    readonly panel: string;
    readonly sizes: string;
}

const PHOTO_LOOKS: Readonly<Record<QuestionsLook, PhotoLook>> = {
    [QuestionsLook.Catering]: {
        content: 'desktop:col-start-2',
        frame: '-mx-gutter mb-[33px] h-[clamp(260px,48.2vw,378px)] rounded-b-[28px] desktop:absolute desktop:top-[calc(var(--spacing-panel)+var(--radius-panel))] desktop:left-0 desktop:m-0 desktop:h-[calc(100%-2*var(--spacing-panel)-var(--radius-panel))] desktop:w-[calc(50vw-36px)] desktop:rounded-none desktop:rounded-r-[44px]',
        link: 'mt-space-20',
        list: 'mt-5 desktop:mt-7',
        panel: 'max-desktop:pt-0 desktop:grid desktop:min-h-[760px] desktop:grid-cols-2 desktop:items-center desktop:gap-x-18 narrow:gap-x-11',
        sizes: '(max-width: 50em) 100vw, max(50vw - 36px, 749px)',
    },
    [QuestionsLook.Contact]: {
        frame: '-mx-gutter mb-[23px] h-[calc(56vw+var(--radius-panel))] rounded-b-[28px] desktop:mr-0 desktop:mb-0 desktop:h-auto desktop:min-h-[640px] desktop:self-stretch desktop:rounded-none desktop:rounded-r-[44px] narrow:-mr-gutter narrow:mb-10 narrow:h-[calc(340px+var(--radius-panel))] narrow:min-h-0 narrow:rounded-none narrow:rounded-b-[44px]',
        image: 'object-[50%_30%]!',
        list: 'mt-4 desktop:mt-8',
        panel: 'max-desktop:pt-0 [--questions-line:var(--color-primary-300)] desktop:grid desktop:grid-cols-2 desktop:items-center desktop:gap-x-16 narrow:grid-cols-[minmax(0,1fr)] narrow:pt-0',
        sizes: '(max-width: 73.75em) 100vw, max(50vw - 32px, 640px)',
    },
};

const TEXT_ONLY = {
    content:
        'desktop:grid desktop:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] desktop:grid-rows-[auto_auto_1fr] desktop:items-start desktop:gap-x-18',
    list: 'desktop:[grid-area:1/2/5/3] desktop:mt-0',
} as const;

const LINE_ON_LIGHT = '[--questions-line:var(--color-primary-300)]';

export function QuestionsPanel({
    id,
    look,
    part: { link, photo, questions, text, title },
    tone,
}: {
    readonly id?: string | undefined;
    readonly look: QuestionsLook;
    readonly part: PageQuestions;
    readonly tone?: PanelTone;
}) {
    const withPhoto = PHOTO_LOOKS[look];

    return (
        <Panel
            className={cn(
                photo
                    ? withPhoto.panel
                    : look === QuestionsLook.Contact && LINE_ON_LIGHT,
            )}
            id={id}
            tone={tone}
        >
            {photo && (
                <Enter
                    className={cn('relative overflow-clip', withPhoto.frame)}
                    effect={EntranceEffect.Unroll}
                >
                    <Photo
                        boxShape={1}
                        className={withPhoto.image}
                        photo={photo}
                        sizes={withPhoto.sizes}
                    />
                </Enter>
            )}
            <div className={photo ? withPhoto.content : TEXT_ONLY.content}>
                <PanelTitle>{title}</PanelTitle>
                <PanelText
                    className="mt-space-14 max-w-none desktop:mt-space-14 desktop:text-18"
                    text={text}
                />
                <div
                    className={cn(withPhoto.list, !photo && TEXT_ONLY.list)}
                >
                    <QuestionList questions={questions} />
                </div>
                {link && (
                    <ArrowLink
                        className={cn(
                            'justify-self-start',
                            withPhoto.link,
                        )}
                        link={link}
                    />
                )}
            </div>
        </Panel>
    );
}
