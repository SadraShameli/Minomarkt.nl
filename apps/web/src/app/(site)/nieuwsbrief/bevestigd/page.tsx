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

interface ConfirmedPageProps {
    readonly searchParams: Promise<
        Readonly<Record<string, string | string[] | undefined>>
    >;
}

const confirm = cache(async (code: string): Promise<ResultKind> =>
    resultOf(await confirmNewsletter({ code })),
);

async function readResult({
    searchParams,
}: ConfirmedPageProps): Promise<ResultKind> {
    const link = CodeInput.safeParse(await searchParams);
    return link.success ? confirm(link.data.code) : ResultKind.Failed;
}

export async function generateMetadata(
    props: ConfirmedPageProps,
): Promise<Metadata> {
    return {
        referrer: 'strict-origin',
        robots: { follow: false, index: false },
        title: RESULT_TEXTS[await readResult(props)].title,
    };
}

export default async function ConfirmedPage(props: ConfirmedPageProps) {
    return (
        <main>
            <NewsletterResult result={await readResult(props)} />
        </main>
    );
}
