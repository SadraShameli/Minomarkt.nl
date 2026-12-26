import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { connection } from 'next/server';

import { LivePreview } from '~/content/admin/live-preview';
import { environment } from '~/environment';
import { readDraft } from '~/server/content';
import { ArticleView } from '~/views/article/article-view';
import { OpenPageView } from '~/views/content-page';
import type { SearchParams } from '~/views/types';

export const metadata: Metadata = {
    robots: { follow: false, index: false },
    title: 'Voorbeeld',
};

export default async function PreviewPage({
    params,
    searchParams,
}: {
    readonly params: Promise<{ collection: string; id: string }>;
    readonly searchParams: SearchParams;
}) {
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
                <OpenPageView page={draft.page} searchParams={searchParams} />
            )}
        </main>
    );
}
