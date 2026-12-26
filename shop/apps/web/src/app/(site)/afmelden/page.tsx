import type { Metadata } from 'next';

import { StopLink } from './stop-link';
import { StopNotice, WrongStopLink } from './stop-notice';

export const metadata: Metadata = {
    referrer: 'no-referrer',
    robots: { follow: false, index: false },
    title: 'Afmelden',
};

interface StopPageProps {
    readonly searchParams: Promise<
        Readonly<Record<string, string | string[] | undefined>>
    >;
}

export default async function StopPage({ searchParams }: StopPageProps) {
    const link = StopLink.safeParse(await searchParams);
    return (
        <main>
            {link.success ? (
                <StopNotice link={link.data} />
            ) : (
                <WrongStopLink />
            )}
        </main>
    );
}
