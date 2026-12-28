import { CodeInput } from '@minomarkt/shared/shapes/basics';
import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { notFound } from 'next/navigation';

import { Lock } from '~/components/drawings/lock';
import { MovementName } from '~/components/drawings/motions';
import { MovingDrawing } from '~/components/drawings/moving-drawing';
import { NoticePage } from '~/components/page/notice-page';
import { NoticeSign } from '~/components/page/notice-sign';
import { PartMessages } from '~/components/part-messages';
import { routes } from '~/lib/routes';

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
    const [common, t] = await Promise.all([
        getTranslations('common'),
        getTranslations('pages'),
    ]);
    return (
        <main>
            <NoticePage
                trail={[
                    { title: common('home'), url: routes.home },
                    { title: t('ownData.title') },
                ]}
            >
                <NoticeSign
                    face={{
                        action: (
                            <PartMessages parts={['pages']}>
                                <DownloadButton code={link.data.code} />
                            </PartMessages>
                        ),
                        drawing: (
                            <MovingDrawing movement={MovementName.Lock}>
                                <Lock />
                            </MovingDrawing>
                        ),
                        text: t('ownData.text'),
                        title: t('ownData.title'),
                    }}
                />
            </NoticePage>
        </main>
    );
}
