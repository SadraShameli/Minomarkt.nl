import { isProblem } from '@minomarkt/shared/shapes/answers';
import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { notFound } from 'next/navigation';

import { readSettings } from '~/server/shop';

import { AlertLink } from './alert-link';
import { AlertNotice, WrongAlertLink } from './alert-notice';

export async function generateMetadata(): Promise<Metadata> {
    const t = await getTranslations('pages');
    return {
        referrer: 'strict-origin',
        robots: { follow: false, index: false },
        title: t('alert.page'),
    };
}

export default async function StockAlertPage({
    searchParams,
}: PageProps<'/[locale]/voorraadmelding'>) {
    const given = await searchParams;
    const settings = await readSettings();
    if (!isProblem(settings) && !settings.messages.stockAlertConfirm) {
        notFound();
    }
    const link = AlertLink.safeParse(given);
    return (
        <main>
            {link.success ? (
                <AlertNotice link={link.data} />
            ) : (
                <WrongAlertLink />
            )}
        </main>
    );
}
