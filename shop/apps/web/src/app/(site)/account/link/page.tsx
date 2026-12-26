import type { Metadata } from 'next';

import {
    askedMoment,
    MOMENT_PARAMETER,
} from '~/features/account/link/link-address';
import { LinkPage } from '~/features/account/link/link-page';

export const metadata: Metadata = { referrer: 'strict-origin' };

interface AccountLinkPageProps {
    readonly searchParams: Promise<
        Readonly<Record<string, string | string[] | undefined>>
    >;
}

export default async function AccountLinkPage({
    searchParams,
}: AccountLinkPageProps) {
    const moment = askedMoment((await searchParams)[MOMENT_PARAMETER]);

    return <LinkPage moment={moment} />;
}
