import { CodeInput } from '@minomarkt/shared/shapes/answers';
import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { notFound } from 'next/navigation';

import { PartMessages } from '~/components/part-messages';

import { DownloadButton } from './download-button';

export async function generateMetadata(): Promise<Metadata> {
    const t = await getTranslations('pages');
    return {
        referrer: 'strict-origin',
        robots: { follow: false, index: false },
        title: t('ownData.title'),
    };
}

export default async function OwnDataPage({
    searchParams,
}: PageProps<'/[locale]/mijn-gegevens'>) {
    const link = CodeInput.safeParse(await searchParams);
    if (!link.success) {
        notFound();
    }
    const t = await getTranslations('pages');
    return (
        <main className="flex flex-col gap-space-20-24 px-gutter py-panel">
            <h1 className="text-27-32 font-extrabold desktop:text-40-48">
                {t('ownData.title')}
            </h1>
            <p>{t('ownData.text')}</p>
            <PartMessages parts={['pages']}>
                <DownloadButton code={link.data.code} />
            </PartMessages>
        </main>
    );
}
