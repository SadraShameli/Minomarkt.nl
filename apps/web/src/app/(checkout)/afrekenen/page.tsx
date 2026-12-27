import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { connection } from 'next/server';

import { readPage } from '~/server/content/pages';
import { describeContentPage, OpenPageView } from '~/views/content-page';

const ADDRESS = '/afrekenen/';

export async function generateMetadata({
    searchParams,
}: PageProps<'/afrekenen'>): Promise<Metadata> {
    await searchParams;
    return {
        ...(await describeContentPage(ADDRESS, searchParams)),
        robots: { follow: false, index: false },
    };
}

export default async function CheckoutPage({
    searchParams,
}: PageProps<'/afrekenen'>) {
    await connection();
    const page = await readPage(ADDRESS);
    if (page === null || page.needsPassword) {
        notFound();
    }
    return <OpenPageView page={page} searchParams={searchParams} />;
}
