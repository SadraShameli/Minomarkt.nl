import * as z from 'zod';

import { readArticles } from '~/server/content';
import { ArticleCards } from '~/views/parts/article-card';
import { Words } from '~/views/parts/block-values';
import { readCards } from '~/views/parts/read-cards';
import { Section } from '~/views/parts/section';
import type { BlockProps } from '~/views/types';

const Values = z.object({ title: Words });

export async function KnowledgeBase({ block, page }: BlockProps) {
    const articles = await readCards(
        (await readArticles()).filter(
            ({ address }) => address !== page.address,
        ),
    );

    return (
        articles.length > 0 && (
            <Section title={Values.parse(block).title}>
                <ArticleCards articles={articles} />
            </Section>
        )
    );
}
