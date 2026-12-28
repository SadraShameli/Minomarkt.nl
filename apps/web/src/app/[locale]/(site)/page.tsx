import type { Metadata } from 'next';
import { connection } from 'next/server';

import { ArrivedMessages } from '~/components/messages/arrived-messages';
import { routes } from '~/lib/routes';
import { describeContentPage } from '~/views/describe-content-page';
import { HomeView } from '~/views/home/home-view';
import { PageFrame } from '~/views/page-frame';

export async function generateMetadata({
    searchParams,
}: PageProps<'/[locale]'>): Promise<Metadata> {
    await connection();
    return describeContentPage(routes.home, searchParams);
}

export default async function HomePage({
    searchParams,
}: PageProps<'/[locale]'>) {
    await connection();
    return (
        <>
            <PageFrame address={routes.home}>
                {(page) => <HomeView page={page} searchParams={searchParams} />}
            </PageFrame>
            <ArrivedMessages />
        </>
    );
}
