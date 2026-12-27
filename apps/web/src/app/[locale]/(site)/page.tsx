import type { Metadata } from 'next';
import { connection } from 'next/server';

import { routes } from '~/lib/routes';
import { ContentPage, describeContentPage } from '~/views/content-page';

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
    return <ContentPage address={routes.home} searchParams={searchParams} />;
}
