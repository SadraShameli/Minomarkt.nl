import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { connection } from 'next/server';

import { readPage } from '~/server/content';
import {
    describeContentPage,
    OpenPageView,
} from '~/views/content-page';
import type { SearchParams } from '~/views/types';

const ADDRESS = '/afrekenen/';

export async function generateMetadata(): Promise<Metadata> {
    return {
        ...(await describeContentPage(ADDRESS)),
        robots: { follow: false, index: false },
    };
}

export default async function CheckoutPage({
    searchParams,
}: {
    readonly searchParams: SearchParams;
}) {
    await connection();
    const page = await readPage(ADDRESS);
    if (page === null || page.needsPassword) {
        notFound();
    }
    return <OpenPageView page={page} searchParams={searchParams} />;
}
