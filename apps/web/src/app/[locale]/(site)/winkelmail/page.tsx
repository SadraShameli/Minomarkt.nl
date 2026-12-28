import { CodeInput } from '@minomarkt/shared/shapes/basics';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';

import { ConfirmForm } from './confirm-form';

export const metadata: Metadata = {
    referrer: 'strict-origin',
    robots: { follow: false, index: false },
    title: 'Adres voor meldingen bevestigen',
};

export default async function ShopMailboxPage({
    searchParams,
}: PageProps<'/[locale]/winkelmail'>) {
    const link = CodeInput.safeParse(await searchParams);
    if (!link.success) {
        notFound();
    }
    return (
        <main dir="ltr" lang="nl">
            <ConfirmForm code={link.data.code} />
        </main>
    );
}
