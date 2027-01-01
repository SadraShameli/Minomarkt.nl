import type { SearchParams } from 'nuqs/server';

import {
    questionsOf,
    type ShownQuestion,
} from '~/blocks/accordion/questions-of';
import { FoldCard, FoldCards } from '~/components/page/fold-cards';
import { unbroken } from '~/lib/unbroken';
import { BlockNode } from '~/views/parts/block-values';
import { SiteText } from '~/views/parts/site-text';
import { Blocks } from '~/views/render-blocks';
import type { PageContent } from '~/views/types';

const FOLD_BLOCK = 'accordion';

const FOLD_TEXT =
    'typeset-answer [&_strong]:font-medium [--typeset-dot-color:var(--color-primary-600)] [--typeset-dot-size:9px] [--typeset-dot-top:0.62em] [--typeset-item-inset:var(--spacing-space-23-28)] [&_:is(h3,h4)]:mt-space-18-22 [&_:is(h3,h4)]:mb-1.5 [&_:is(h3,h4)]:text-16-18 [&_:is(h3,h4)]:leading-[1.3] [&_:is(h3,h4)]:font-bold [&_:is(h3,h4)]:tracking-normal [&_:is(h3,h4):first-child]:mt-1.5 [&_:is(p,ul,ol)]:mt-0!';

function Folds({
    questions,
}: {
    readonly questions: readonly ShownQuestion[];
}) {
    return (
        <FoldCards className="mt-3.5 desktop:mt-4.5" data-not-typeset="">
            {questions.map(({ answer, id, question }) => (
                <FoldCard name={unbroken(question)} value={id} key={id}>
                    <SiteText className={FOLD_TEXT} text={answer} />
                </FoldCard>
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
