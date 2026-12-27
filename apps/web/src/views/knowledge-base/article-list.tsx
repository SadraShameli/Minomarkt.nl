import { getTranslations } from 'next-intl/server';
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

const BAR =
    '[--list-search:420px] max-desktop:[&_[role=group]]:flex-wrap max-desktop:[&_[role=group]]:overflow-visible max-[381px]:[&_[role=group]]:gap-1 max-desktop:[&_[data-slot=list-choice]]:px-[13px] max-[381px]:[&_[data-slot=list-choice]]:px-2.5 max-[381px]:[&_[data-slot=list-choice]]:text-[15px]';

interface ArticleListProps {
    readonly address: string;
    readonly searchParams: Promise<SearchParams>;
}

export async function ArticleList({ address, searchParams }: ArticleListProps) {
    const [articles, topics, params, common, t] = await Promise.all([
        readArticles(),
        readTopics(),
        searchParams,
        getTranslations('common'),
        getTranslations('pages.articles'),
    ]);
    const asked = askedArticles(params);
    const { articles: found, hasFailed } = await findArticles(
        asked.word,
        articles,
    );
    const list = articlesListOf({
        address,
        allLabel: t('all'),
        articles,
        asked,
        found,
        topics,
    });
    const { choices, isFirstLarge, pages, question, total } = list;
    const cards = cardsOf(list.articles);

    return (
        <List hasFailed={hasFailed}>
            <Enter effect={EntranceEffect.Rise}>
                <ListBar
                    choices={{
                        items: choices,
                        label: t('topic'),
                        parameter: ArticlesParameter.Topic,
                    }}
                    className={BAR}
                    search={{
                        parameter: ArticlesParameter.Search,
                        placeholder: t('search'),
                        value: question.word,
                    }}
                    url={address}
                />
            </Enter>
            <Enter effect={EntranceEffect.Rise}>
                <ListStatus
                    clearLabel={clearLabel(question, common)}
                    count={t('count', { count: total })}
                    isClearShown={question.topic !== '' || question.word !== ''}
                    url={address}
                />
            </Enter>
            <ListResults>
                {hasFailed && (
                    <p className="mb-space-20-24 font-bold" role="alert">
                        {t('noAnswer')}
                    </p>
                )}
                {cards.length > 0 ? (
                    <ArticleCards
                        articles={cards}
                        isFirstLarge={isFirstLarge}
                    />
                ) : (
                    <ListEmpty
                        clearLabel={clearLabel(question, common)}
                        text={emptyAdvice(question, t)}
                        title={t('none')}
                        url={address}
                    />
                )}
                <Pager
                    addresses={pages}
                    current={question.page}
                    label={t('pager')}
                />
            </ListResults>
        </List>
    );
}
