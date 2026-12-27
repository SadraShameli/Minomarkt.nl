import type { Metadata } from 'next';
import { connection } from 'next/server';

import { HOME_ADDRESS } from '~/content/fields/address';
import { ContentPage, describeContentPage } from '~/views/content-page';
import type { SearchParams } from '~/views/types';

interface HomePageProps {
    readonly searchParams: SearchParams;
}

export async function generateMetadata({
    searchParams,
}: HomePageProps): Promise<Metadata> {
    await connection();
    return describeContentPage(HOME_ADDRESS, searchParams);
}

export default async function HomePage({ searchParams }: HomePageProps) {
    await connection();
    return <ContentPage address={HOME_ADDRESS} searchParams={searchParams} />;
}
