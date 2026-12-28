import * as z from 'zod';

import { readArticles } from '~/server/content/articles';
import { actionsOf } from '~/views/parts/actions';
import { ArticleCards } from '~/views/parts/article-card';
import { cardsOf } from '~/views/parts/article-facts';
import { LinkValue, Words } from '~/views/parts/block-values';
import { Section } from '~/views/parts/section';
import type { BlockProps } from '~/views/types';

const Values = z.object({
    button: LinkValue,
    count: z.int().min(1).max(12),
    text: Words,
    title: Words,
});

export async function LatestArticles({ block, page }: BlockProps) {
    const { button, count, text, title } = Values.parse(block);
    const articles = cardsOf(
        (await readArticles())
            .filter(({ address }) => address !== page.address)
            .slice(0, count),
    );

    return (
        articles.length > 0 && (
            <Section actions={actionsOf([button])} text={text} title={title}>
                <ArticleCards articles={articles} />
            </Section>
        )
    );
}
