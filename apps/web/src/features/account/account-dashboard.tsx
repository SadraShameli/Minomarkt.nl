import 'server-only';

import { AccountPlace } from '@minomarkt/shared/values/people';
import { getLocale } from 'next-intl/server';
import type { SearchParams } from 'nuqs/server';

import { redirect } from '~/lib/i18n/navigation';
import { Parameter } from '~/lib/parameters';

import { askedPlace, returnAddress } from './frame/sections';
import { type KnownCustomer, SignedIn } from './frame/signed-in';
import { Overview } from './overview/overview';
import { readShownOverview } from './overview/read-overview';
import { whenSignedIn } from './server/own';

interface AccountDashboardProps {
    readonly heading: string;
    readonly intro: string;
    readonly searchParams: Promise<SearchParams>;
}

export async function AccountDashboard({
    heading,
    intro,
    searchParams,
}: AccountDashboardProps) {
    const returnTo = askedPlace((await searchParams)[Parameter.Return]);

    const reading = whenSignedIn(readShownOverview);

    async function show(known: KnownCustomer) {
        return returnTo === AccountPlace.Dashboard ? (
            <Overview {...known} reading={reading} text={intro} />
        ) : (
            redirect({
                href: returnAddress(returnTo),
                locale: await getLocale(),
            })
        );
    }

    return (
        <SignedIn
            address={returnAddress(returnTo)}
            heading={heading}
            intro={intro}
            returnTo={returnTo}
        >
            {show}
        </SignedIn>
    );
}
