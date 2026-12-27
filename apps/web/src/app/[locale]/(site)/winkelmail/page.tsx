import { CodeInput } from '@minomarkt/shared/shapes/answers';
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
        <main
            className="flex flex-col gap-space-20-24 px-gutter py-panel"
            dir="ltr"
            lang="nl"
        >
            <h1 className="text-27-32 font-extrabold desktop:text-40-48">
                Adres voor meldingen
            </h1>
            <ConfirmForm code={link.data.code} />
        </main>
    );
}
