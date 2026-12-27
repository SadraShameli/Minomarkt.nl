import type { SearchParams } from 'nuqs/server';

import { EntranceEffect } from '~/components/motion/effects';
import { Enter } from '~/components/motion/enter';
import { List, ListResults } from '~/components/page/list';
import { ListBar } from '~/components/page/list-bar';
import { ListEmpty } from '~/components/page/list-empty';
import { ListStatus } from '~/components/page/list-status';
import { Pager } from '~/components/page/pager';
import { readArticles, readTopics } from '~/server/content/articles';
import { ArticleCards } from '~/views/parts/article-card';
import { cardsOf } from '~/views/parts/article-facts';

import { findArticles } from './find-articles';
import {
    articlesListOf,
    ArticlesParameter,
    askedArticles,
    clearLabel,
    emptyAdvice,
} from './list-address';

const NO_SEARCH = 'Zoeken lukt nu even niet. Probeer het zo opnieuw.';

const BAR =
    '[--list-search:420px] max-desktop:[&_[role=group]]:flex-wrap max-desktop:[&_[role=group]]:overflow-visible max-[381px]:[&_[role=group]]:gap-1 max-desktop:[&_[data-slot=list-choice]]:px-[13px] max-[381px]:[&_[data-slot=list-choice]]:px-2.5 max-[381px]:[&_[data-slot=list-choice]]:text-[15px]';

interface ArticleListProps {
    readonly address: string;
    readonly searchParams: Promise<SearchParams>;
}

export async function ArticleList({ address, searchParams }: ArticleListProps) {
    const [articles, topics, params] = await Promise.all([
        readArticles(),
        readTopics(),
        searchParams,
    ]);
    const asked = askedArticles(params);
    const { articles: found, hasFailed } = await findArticles(
        asked.word,
        articles,
    );
    const list = articlesListOf({ address, articles, asked, found, topics });
    const { choices, isFirstLarge, pages, question, total } = list;
    const cards = cardsOf(list.articles);

    return (
        <List hasFailed={hasFailed}>
            <Enter effect={EntranceEffect.Rise}>
                <ListBar
                    choices={{
                        items: choices,
                        label: 'Onderwerp',
                        parameter: ArticlesParameter.Topic,
                    }}
                    className={BAR}
                    search={{
                        parameter: ArticlesParameter.Search,
                        placeholder: 'Zoek een artikel',
                        value: question.word,
                    }}
                    url={address}
                />
            </Enter>
            <Enter effect={EntranceEffect.Rise}>
                <ListStatus
                    clearLabel={clearLabel(question)}
                    count={total === 1 ? '1 artikel' : `${total} artikelen`}
                    isClearShown={question.topic !== '' || question.word !== ''}
                    url={address}
                />
            </Enter>
            <ListResults>
                {hasFailed && (
                    <p className="mb-space-20-24 font-bold" role="alert">
                        {NO_SEARCH}
                    </p>
                )}
                {cards.length > 0 ? (
                    <ArticleCards
                        articles={cards}
                        isFirstLarge={isFirstLarge}
                    />
                ) : (
                    <ListEmpty
                        clearLabel={clearLabel(question)}
                        text={emptyAdvice(question)}
                        title="Geen artikelen gevonden"
                        url={address}
                    />
                )}
                <Pager
                    addresses={pages}
                    current={question.page}
                    label="Paginering van artikelen"
                />
            </ListResults>
        </List>
    );
}
