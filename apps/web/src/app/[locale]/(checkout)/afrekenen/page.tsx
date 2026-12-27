import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { connection } from 'next/server';

import { Checkout } from '~/blocks/checkout/checkout';
import { routes } from '~/lib/routes';
import { readPage } from '~/server/content/pages';
import { describeContentPage } from '~/views/describe-content-page';
import { neededBlock } from '~/views/parts/page-blocks';
import { ScreenBlock } from '~/views/screen-block';

export async function generateMetadata({
    searchParams,
}: PageProps<'/[locale]/afrekenen'>): Promise<Metadata> {
    await searchParams;
    return {
        ...(await describeContentPage(routes.checkout.index, searchParams)),
        robots: { follow: false, index: false },
    };
}

export default async function CheckoutPage({
    searchParams,
}: PageProps<'/[locale]/afrekenen'>) {
    await connection();
    const page = await readPage(routes.checkout.index);
    if (page === null || page.needsPassword) {
        notFound();
    }
    return (
        <ScreenBlock
            block={neededBlock(page.blocks, 'checkout')}
            page={page}
            searchParams={searchParams}
            View={Checkout}
        />
    );
}
