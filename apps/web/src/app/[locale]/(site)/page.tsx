import type { Metadata } from 'next';

import { ArrivedMessages } from '~/components/messages/arrived-messages';
import { routes } from '~/lib/routes';
import { describeContentPage } from '~/views/describe-content-page';
import { HomeView } from '~/views/home/home-view';
import { PageFrame } from '~/views/page-frame';

export const prefetch = 'partial';

export async function generateMetadata({
    searchParams,
}: PageProps<'/[locale]'>): Promise<Metadata> {
    return describeContentPage(routes.home, searchParams);
}

export default function HomePage({ searchParams }: PageProps<'/[locale]'>) {
    return (
        <>
            <PageFrame address={routes.home}>
                {(page) => <HomeView page={page} searchParams={searchParams} />}
            </PageFrame>
            <ArrivedMessages />
        </>
    );
}
