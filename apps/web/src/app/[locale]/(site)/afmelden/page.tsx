import type { Metadata } from 'next';

import { StopLink } from './stop-link';
import { StopNotice, WrongStopLink } from './stop-notice';

export const metadata: Metadata = {
    referrer: 'strict-origin',
    robots: { follow: false, index: false },
    title: 'Afmelden',
};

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
