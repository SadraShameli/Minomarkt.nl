'use client';

import type { Id } from '@minomarkt/shared/shapes/basics';
import { ListGroup } from '@minomarkt/shared/values/search';
import { useQuery } from '@tanstack/react-query';
import { useLocale, useTranslations } from 'next-intl';
import { useMemo, useState } from 'react';

import { EntranceEffect } from '~/components/motion/effects';
import { Enter } from '~/components/motion/enter';
import { AddressHere } from '~/components/page/address-here';
import { List, ListResults } from '~/components/page/list';
import { ListBar } from '~/components/page/list-bar';
import { ListEmpty } from '~/components/page/list-empty';
import { ListStatus } from '~/components/page/list-status';
import { ListTitle } from '~/components/page/list-title';
import { Pager } from '~/components/page/pager';
import { foundIds } from '~/features/search/found-ids-query';
import { parametersOf } from '~/lib/list-question';
import {
    type ArticleCardFacts,
    ArticleCards,
} from '~/views/parts/article-card';

import {
    articlesAddress,
    articlesListOf,
    ArticlesParameter,
    askedArticles,
    clearLabel,
    emptyAdvice,
    type ListedTopic,
} from './list-address';

export interface ListedArticle extends ArticleCardFacts {
    readonly topic: { readonly id: Id } | null;
}

interface ArticlesHereProps {
    readonly address: string;
    readonly articles: readonly ListedArticle[];
    readonly firstIds: readonly Id[] | null;
    readonly names: Readonly<Record<string, string>>;
    readonly pageWords: string;
    readonly search: string;
    readonly topics: readonly ListedTopic[];
}

const BAR =
    '[--list-search:420px] max-desktop:[&_[role=group]]:flex-wrap max-desktop:[&_[role=group]]:overflow-visible max-[381px]:[&_[role=group]]:gap-1 max-desktop:[&_[data-slot=list-choice]]:px-[13px] max-[381px]:[&_[data-slot=list-choice]]:px-2.5 max-[381px]:[&_[data-slot=list-choice]]:text-[15px]';

function useFoundArticles({
    articles,
    firstIds,
    search: firstSearch,
}: Pick<ArticlesHereProps, 'articles' | 'firstIds' | 'search'>) {
    const locale = useLocale();
    const [search, setSearch] = useState(firstSearch);
    const first = askedArticles(parametersOf(firstSearch));
    const asked = askedArticles(parametersOf(search));
    const [last, setLast] = useState({ asked: first, ids: firstIds });
    const isFirstWord = asked.word === first.word;
    const { data, isError } = useQuery({
        ...foundIds({ group: ListGroup.Articles, word: asked.word }, locale),
        enabled: asked.word !== '' && !isFirstWord,
    });
    const ids = isFirstWord ? firstIds : (data?.ids ?? null);
    const isAnswered = asked.word === '' || ids !== null;
    const isKnown =
        JSON.stringify([asked, ids]) ===
        JSON.stringify([last.asked, last.ids]);
    if (isAnswered && !isKnown) {
        setLast({ asked, ids });
    }
    const shown = isAnswered ? { asked, ids } : last;
    const hasFailed = !isAnswered && (isError || isFirstWord);

    return {
        asked: shown.asked,
        found:
            shown.asked.word === ''
                ? articles
                : (shown.ids ?? []).flatMap((id) =>
                      articles.filter((article) => article.id === id),
                  ),
        hasFailed,
        setSearch,
        waitsFor: isAnswered || hasFailed ? null : asked,
    };
}

export function ArticlesHere({
    address,
    articles,
    firstIds,
    names,
    pageWords,
    search,
    topics,
}: ArticlesHereProps) {
    const common = useTranslations('common');
    const t = useTranslations('articles');
    const { asked, found, hasFailed, setSearch, waitsFor } = useFoundArticles({
        articles,
        firstIds,
        search,
    });
    const answeredHere = useMemo(
        () => ({
            waitsFor:
                waitsFor === null ? null : articlesAddress(address, waitsFor),
        }),
        [address, waitsFor],
    );
    const {
        articles: shown,
        choices,
        isFirstLarge,
        pages,
        question,
        total,
    } = articlesListOf({
        address,
        allLabel: t('all'),
        articles,
        asked,
        found,
        topics,
    });

    return (
        <>
            <AddressHere onRead={setSearch} />
            <List answeredHere={answeredHere} hasFailed={hasFailed}>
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
                        isClearShown={
                            question.topic !== '' || question.word !== ''
                        }
                        url={address}
                    />
                </Enter>
                <ListResults>
                    {hasFailed && (
                        <p className="mb-space-20-24 font-bold" role="alert">
                            {t('noAnswer')}
                        </p>
                    )}
                    {shown.length > 0 ? (
                        <ArticleCards
                            articles={shown}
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
            <ListTitle
                name={names[question.topic] ?? names['']}
                page={question.page}
                words={pageWords}
            />
        </>
    );
}
