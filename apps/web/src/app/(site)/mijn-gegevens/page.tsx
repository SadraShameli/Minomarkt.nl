import { CodeInput } from '@minomarkt/shared/shapes/answers';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';

import { DownloadButton } from './download-button';

export const metadata: Metadata = {
    referrer: 'strict-origin',
    robots: { follow: false, index: false },
    title: 'Mijn gegevens',
};

interface OwnDataPageProps {
    readonly searchParams: Promise<
        Readonly<Record<string, string | string[] | undefined>>
    >;
}

export default async function OwnDataPage({ searchParams }: OwnDataPageProps) {
    const link = CodeInput.safeParse(await searchParams);
    if (!link.success) {
        notFound();
    }
    return (
        <main className="flex flex-col gap-space-20-24 px-gutter py-panel">
            <h1 className="text-27-32 font-extrabold desktop:text-40-48">
                Mijn gegevens
            </h1>
            <p>
                Hier download je de kopie van je gegevens. Dat kan 7 dagen lang,
                zo vaak als je wilt. Bewaar het bestand op een veilige plek. Met
                het gegevensbestand kan een ander programma je gegevens inlezen.
            </p>
            <DownloadButton code={link.data.code} />
        </main>
    );
}
