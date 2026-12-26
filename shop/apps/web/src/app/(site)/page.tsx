import type { Metadata } from 'next';
import { connection } from 'next/server';

import { HOME_ADDRESS } from '~/content/fields/address';
import { ContentPage, describeContentPage } from '~/views/content-page';
import type { SearchParams } from '~/views/types';

export async function generateMetadata(): Promise<Metadata> {
    await connection();
    return describeContentPage(HOME_ADDRESS);
}

export default async function HomePage({
    searchParams,
}: {
    readonly searchParams: SearchParams;
}) {
    await connection();
    return <ContentPage address={HOME_ADDRESS} searchParams={searchParams} />;
}
