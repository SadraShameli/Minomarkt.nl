import { getTranslations } from 'next-intl/server';
import type { SearchParams } from 'nuqs/server';

import { PAGE_IN_WORDS } from '~/components/page/page-in-words';
import { PartMessages } from '~/components/part-messages';
import { hasOwnHead, pageTitle } from '~/features/findability';
import { searchOf } from '~/lib/list-question';
import { readArticles, readTopics } from '~/server/content/articles';
import type { OpenPage } from '~/server/content/pages';
import { cardsOf } from '~/views/parts/article-facts';

import { ArticlesHere } from './articles-here';
import { findArticles } from './find-articles';
import { askedArticles } from './list-address';

interface ArticleListProps {
    readonly page: Pick<OpenPage, 'address' | 'searchTitle' | 'title'>;
    readonly searchParams: Promise<SearchParams>;
}

export async function ArticleList({
    page: { address, searchTitle, title },
    searchParams,
}: ArticleListProps) {
    const [articles, topics, asked, titles] = await Promise.all([
        readArticles(),
        readTopics(),
        searchParams,
        getTranslations('findability.titles'),
    ]);
    const { word } = askedArticles(asked);
    const { articles: found, hasFailed } = await findArticles(word, articles);
    const cards = cardsOf(articles).map(
        (
            {
                address: ownAddress,
                date,
                id,
                photo,
                readingMinutes,
                summary,
                title: ownTitle,
            },
            place,
        ) => {
            const topic = articles[place]?.topic;
            return {
                address: ownAddress,
                date,
                id,
                photo,
                readingMinutes,
                summary,
                title: ownTitle,
                topic: topic ? { id: topic.id } : null,
            };
        },
    );

    return (
        <PartMessages parts={['articles']}>
            <ArticlesHere
                address={address}
                articles={cards}
                firstIds={
                    word === '' || hasFailed ? null : found.map(({ id }) => id)
                }
                names={Object.fromEntries([
                    ['', pageTitle({ name: title, searchTitle })],
                    ...topics
                        .filter(hasOwnHead)
                        .map((topic): [string, string] => [
                            topic.address,
                            pageTitle(topic),
                        ]),
                ])}
                pageWords={titles('page', { page: PAGE_IN_WORDS })}
                search={searchOf(asked)}
                topics={topics.map(({ address: own, id, name }) => ({
                    address: own,
                    id,
                    name,
                }))}
            />
        </PartMessages>
    );
}
