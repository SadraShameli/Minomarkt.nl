import type { Metadata } from 'next';

import { BUILD_ONLY } from '~/lib/build-only';
import { pathOf } from '~/lib/paths';
import { askedQuestion } from '~/server/asked-question';
import { ContentPage } from '~/views/content-page';
import { describeContentPage } from '~/views/describe-content-page';
import { ORDER_VIEWS } from '~/views/order-views';

type Asked = PageProps<'/[locale]/~list/[question]/~order/[...path]'>;

export function generateStaticParams() {
    return [{ path: [BUILD_ONLY], question: BUILD_ONLY }];
}

export async function generateMetadata({ params }: Asked): Promise<Metadata> {
    return describeContentPage(
        pathOf((await params).path),
        askedQuestion(params),
    );
}

export default async function AskedOrderPage({ params }: Asked) {
    return (
        <ContentPage
            address={pathOf((await params).path)}
            searchParams={askedQuestion(params)}
            views={ORDER_VIEWS}
        />
    );
}
