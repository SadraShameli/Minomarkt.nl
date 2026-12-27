import type { Dish } from '@minomarkt/shared/shapes/catalogue';
import { useLocale } from 'next-intl';
import type { SearchParams } from 'nuqs/server';

import { Panel } from '~/components/page/panels';
import { cn } from '~/lib/utils';
import { Contents } from '~/views/parts/contents';
import { markSections } from '~/views/parts/headings';
import { isFilled } from '~/views/parts/is-filled';
import { READING_TEXT_MARK } from '~/views/parts/reading-mark';
import { CONTENTS_LAYOUT } from '~/views/plain/plain-view';
import { PageText } from '~/views/render-blocks';
import type { PageContent } from '~/views/types';

import { linkDishNames } from './dish-links';

const TEXT = 'min-w-0 text-pretty';

interface ArticleTextProps {
    readonly dishes: readonly Dish[];
    readonly page: PageContent;
    readonly searchParams: Promise<SearchParams>;
}

export function ArticleText({ dishes, page, searchParams }: ArticleTextProps) {
    const locale = useLocale();
    const { sections, ...marked } = markSections({
        ...page,
        text: page.text && linkDishNames(page.text, dishes, locale),
    });
    const hasContents = sections.length > 0;

    return (
        isFilled(marked.text) && (
            <Panel
                className={cn(hasContents && CONTENTS_LAYOUT)}
                {...{ [READING_TEXT_MARK]: '' }}
            >
                <Contents sections={sections} />
                <PageText
                    className={cn(
                        TEXT,
                        hasContents
                            ? 'max-desktop:mt-[23px]'
                            : 'typeset-columns',
                    )}
                    entersByPart
                    page={{ ...page, ...marked }}
                    searchParams={searchParams}
                />
            </Panel>
        )
    );
}
