import type { Metadata } from 'next';

import { FirstView } from '~/features/account/link/first-view';
import {
    askedMoment,
    MOMENT_PARAMETER,
} from '~/features/account/link/link-address';
import { LinkPage } from '~/features/account/link/link-page';

export const metadata: Metadata = { referrer: 'strict-origin' };

export default async function AccountLinkPage({
    searchParams,
}: PageProps<'/[locale]/account/link'>) {
    const moment = askedMoment((await searchParams)[MOMENT_PARAMETER]);

    return (
        <FirstView>
            <LinkPage moment={moment} />
        </FirstView>
    );
}
