import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';

import { StopLink } from './stop-link';
import { StopNotice, WrongStopLink } from './stop-notice';

export async function generateMetadata(): Promise<Metadata> {
    const t = await getTranslations('pages');
    return {
        referrer: 'strict-origin',
        robots: { follow: false, index: false },
        title: t('stop.page'),
    };
}

export default async function StopPage({
    searchParams,
}: PageProps<'/[locale]/afmelden'>) {
    const link = StopLink.safeParse(await searchParams);
    return (
        <main>
            {link.success ? <StopNotice link={link.data} /> : <WrongStopLink />}
        </main>
    );
}
