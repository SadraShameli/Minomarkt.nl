import { CodeInput } from '@minomarkt/shared/shapes/answers';
import type { Metadata } from 'next';
import { cache } from 'react';

import {
    NewsletterResult,
    RESULT_TEXTS,
    ResultKind,
    resultOf,
} from '~/features/requests/newsletter-result';
import { confirmNewsletter } from '~/server/shop';

const confirm = cache(async (code: string): Promise<ResultKind> =>
    resultOf(await confirmNewsletter({ code })),
);

async function readResult({
    searchParams,
}: PageProps<'/[locale]/nieuwsbrief/bevestigd'>): Promise<ResultKind> {
    const link = CodeInput.safeParse(await searchParams);
    return link.success ? confirm(link.data.code) : ResultKind.Failed;
}

export async function generateMetadata(
    props: PageProps<'/[locale]/nieuwsbrief/bevestigd'>,
): Promise<Metadata> {
    return {
        referrer: 'strict-origin',
        robots: { follow: false, index: false },
        title: RESULT_TEXTS[await readResult(props)].title,
    };
}

export default async function ConfirmedPage(
    props: PageProps<'/[locale]/nieuwsbrief/bevestigd'>,
) {
    return (
        <main>
            <NewsletterResult result={await readResult(props)} />
        </main>
    );
}
