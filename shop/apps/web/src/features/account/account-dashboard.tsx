import 'server-only';

import { AccountPlace } from '@minomarkt/shared/shapes/sign-in';
import { redirect } from 'next/navigation';

import {
    askedPlace,
    RETURN_PARAMETER,
    returnAddress,
} from './frame/sections';
import { type KnownCustomer, SignedIn } from './frame/signed-in';
import { Overview } from './overview/overview';
import { startOwnLists } from './server/own-lists';

interface AccountDashboardProps {
    readonly heading: string;
    readonly intro: string;
    readonly searchParams: Promise<
        Readonly<Record<string, string | string[] | undefined>>
    >;
}

export async function AccountDashboard({
    heading,
    intro,
    searchParams,
}: AccountDashboardProps) {
    const returnTo = askedPlace((await searchParams)[RETURN_PARAMETER]);

    const lists = startOwnLists();

    function show(known: KnownCustomer) {
        return returnTo === AccountPlace.Dashboard ? (
            <Overview {...known} lists={lists} text={intro} />
        ) : (
            redirect(returnAddress(returnTo))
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
