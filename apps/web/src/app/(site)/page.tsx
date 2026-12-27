import type { Metadata } from 'next';
import { connection } from 'next/server';

import { HOME_ADDRESS } from '~/content/fields/address';
import { ContentPage, describeContentPage } from '~/views/content-page';

export async function generateMetadata({
    searchParams,
}: PageProps<'/'>): Promise<Metadata> {
    await connection();
    return describeContentPage(HOME_ADDRESS, searchParams);
}

export default async function HomePage({ searchParams }: PageProps<'/'>) {
    await connection();
    return <ContentPage address={HOME_ADDRESS} searchParams={searchParams} />;
}
