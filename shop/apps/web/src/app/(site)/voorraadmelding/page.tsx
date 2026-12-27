import { isProblem } from '@minomarkt/shared/shapes/answers';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';

import { readSettings } from '~/server/shop';

import { AlertLink } from './alert-link';
import { AlertNotice, WrongAlertLink } from './alert-notice';

export const metadata: Metadata = {
    referrer: 'strict-origin',
    robots: { follow: false, index: false },
    title: 'Voorraadmelding',
};

interface StockAlertPageProps {
    readonly searchParams: Promise<
        Readonly<Record<string, string | string[] | undefined>>
    >;
}

export default async function StockAlertPage({
    searchParams,
}: StockAlertPageProps) {
    const [settings, given] = await Promise.all([
        readSettings(),
        searchParams,
    ]);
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
