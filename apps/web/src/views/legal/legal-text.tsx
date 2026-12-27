import type { JSXConverterArgs } from '@payloadcms/richtext-lexical/react';
import type { SearchParams } from 'nuqs/server';
import {
    cloneElement,
    isValidElement,
    type ReactElement,
    type ReactNode,
} from 'react';
import * as z from 'zod';

import {
    questionsOf,
    type ShownQuestion,
} from '~/blocks/accordion/questions-of';
import { EntranceEffect } from '~/components/motion/effects';
import { Enter } from '~/components/motion/enter';
import { FOLD_PART_MARK } from '~/components/motion/fold-content';
import { SplitTitle } from '~/components/motion/split-title';
import { FoldCard, FoldCards } from '~/components/page/fold-cards';
import { unbroken } from '~/lib/unbroken';
import { type AdaptConverters, SiteText } from '~/views/parts/site-text';
import { Blocks } from '~/views/render-blocks';
import type { PageContent } from '~/views/types';

const FOLD_BLOCK = 'accordion';

const BlockNode = z.object({
    fields: z.looseObject({ blockType: z.string(), id: z.string() }),
});

const FOLD_TEXT =
    'typeset-answer [&_strong]:font-medium [--typeset-dot-color:var(--color-primary-600)] [--typeset-dot-size:9px] [--typeset-dot-top:0.62em] [--typeset-item-inset:var(--spacing-space-23-28)] [&_:is(h3,h4)]:mt-space-18-22 [&_:is(h3,h4)]:mb-1.5 [&_:is(h3,h4)]:text-16-18 [&_:is(h3,h4)]:leading-[1.3] [&_:is(h3,h4)]:font-bold [&_:is(h3,h4)]:tracking-normal [&_:is(h3,h4):first-child]:mt-1.5 [&_:is(p,ul,ol)]:mt-0!';

type Convert = (args: JSXConverterArgs) => unknown;
type ShowEntering = (shown: Shown) => ReactNode;

interface ShownProps {
    readonly [FOLD_PART_MARK]?: string;
    readonly children?: ReactNode;
}

type Shown = ReactElement<ShownProps>;

function isFirstLevel({ parent }: JSXConverterArgs): boolean {
    return parent.type === 'root';
}

function isInFirstList({ parent }: JSXConverterArgs): boolean {
    return parent.parent?.type === 'root';
}

function adaptWith(
    convert: unknown,
    isWanted: (args: JSXConverterArgs) => boolean,
    show: ShowEntering,
) {
    return (args: JSXConverterArgs): ReactNode => {
        const shown = (convert as Convert)(args);
        return isValidElement<ShownProps>(shown) && isWanted(args)
            ? show(shown)
            : (shown as ReactNode);
    };
}

function enterHeading(shown: Shown): ReactNode {
    if (shown.type === 'h2') {
        return (
            <SplitTitle
                effect={EntranceEffect.Heading}
                render={cloneElement(shown, { children: undefined })}
            >
                {shown.props.children}
            </SplitTitle>
        );
    }
    return shown.type === 'h3' ? (
        <Enter effect={EntranceEffect.Topic} render={shown} />
    ) : (
        shown
    );
}

const adaptToEntrances: AdaptConverters = (converters) => ({
    ...converters,
    heading: adaptWith(converters.heading, isFirstLevel, enterHeading),
    listitem: adaptWith(converters.listitem, isInFirstList, (shown) => (
        <Enter effect={EntranceEffect.Item} render={shown} />
    )),
    paragraph: adaptWith(converters.paragraph, isFirstLevel, (shown) => (
        <Enter effect={EntranceEffect.Text} render={shown} />
    )),
});

const markPart: ShowEntering = (shown) =>
    cloneElement(shown, { [FOLD_PART_MARK]: '' });

const adaptToFold: AdaptConverters = (converters) => ({
    ...converters,
    heading: adaptWith(converters.heading, isFirstLevel, markPart),
    list: adaptWith(converters.list, isFirstLevel, markPart),
    paragraph: adaptWith(converters.paragraph, isFirstLevel, markPart),
});

function Folds({
    questions,
}: {
    readonly questions: readonly ShownQuestion[];
}) {
    return (
        <FoldCards className="mt-3.5 desktop:mt-4.5" data-not-typeset="">
            {questions.map(({ answer, id, question }) => (
                <Enter
                    effect={EntranceEffect.Fold}
                    key={id}
                    render={
                        <FoldCard name={unbroken(question)} value={id}>
                            <SiteText
                                adapt={adaptToFold}
                                className={FOLD_TEXT}
                                text={answer}
                            />
                        </FoldCard>
                    }
                />
            ))}
        </FoldCards>
    );
}

export async function LegalText({
    page,
    searchParams,
}: {
    readonly page: PageContent;
    readonly searchParams: Promise<SearchParams>;
}) {
    const blocksInText = (page.text?.root.children ?? []).flatMap((node) => {
        const block = BlockNode.safeParse(node).data?.fields;
        return block ? [block] : [];
    });
    const folds = new Map(
        await Promise.all(
            blocksInText
                .filter(({ blockType }) => blockType === FOLD_BLOCK)
                .map(
                    async (block) =>
                        [block.id, await questionsOf(block)] as const,
                ),
        ),
    );

    return (
        <>
            <SiteText
                adapt={adaptToEntrances}
                className="typeset-legal [&_strong]:font-medium"
                showBlock={(node) => {
                    const block = BlockNode.parse(node).fields;
                    const questions = folds.get(block.id);
                    return questions ? (
                        <Folds questions={questions} />
                    ) : (
                        <Blocks
                            blocks={[block]}
                            className="mt-3 desktop:mt-4.5"
                            page={page}
                            searchParams={searchParams}
                        />
                    );
                }}
                text={page.text}
            />
            <Blocks
                blocks={page.blocks}
                className="mt-9 desktop:mt-16"
                page={page}
                searchParams={searchParams}
            />
        </>
    );
}
