import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { connection } from 'next/server';

import { LivePreview } from '~/content/admin/live-preview';
import { environment } from '~/environment';
import { readDraft } from '~/server/content/draft';
import { ALL_VIEWS } from '~/views/all-views';
import { ArticleView } from '~/views/article/article-view';
import { OpenPageView } from '~/views/content-page';

export const metadata: Metadata = {
    robots: { follow: false, index: false },
    title: 'Voorbeeld',
};

export default async function PreviewPage({
    params,
    searchParams,
}: PageProps<'/voorbeeld/[locale]/[collection]/[id]'>) {
    await connection();
    const { collection, id } = await params;
    const draft = await readDraft(collection, id);
    if (draft === null) {
        notFound();
    }
    return (
        <main>
            <LivePreview serverUrl={environment.SITE_ADDRESS} />
            {'article' in draft ? (
                <ArticleView
                    article={draft.article}
                    searchParams={searchParams}
                />
            ) : (
                <OpenPageView
                    isForVisitor
                    page={draft.page}
                    searchParams={searchParams}
                    views={ALL_VIEWS}
                />
            )}
        </main>
    );
}
