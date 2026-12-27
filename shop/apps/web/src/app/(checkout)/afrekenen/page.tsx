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

interface CheckoutPageProps {
    readonly searchParams: SearchParams;
}

export async function generateMetadata({
    searchParams,
}: CheckoutPageProps): Promise<Metadata> {
    await searchParams;
    return {
        ...(await describeContentPage(ADDRESS, searchParams)),
        robots: { follow: false, index: false },
    };
}

export default async function CheckoutPage({
    searchParams,
}: CheckoutPageProps) {
    await connection();
    const page = await readPage(ADDRESS);
    if (page === null || page.needsPassword) {
        notFound();
    }
    return <OpenPageView page={page} searchParams={searchParams} />;
}
