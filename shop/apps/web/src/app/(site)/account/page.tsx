import { AccountPlace } from '@minomarkt/shared/shapes/sign-in';
import { redirect } from 'next/navigation';

import {
    askedPlace,
    RETURN_PARAMETER,
    returnAddress,
} from '~/features/account/frame/sections';
import {
    type KnownCustomer,
    SignedIn,
} from '~/features/account/frame/signed-in';
import { Overview } from '~/features/account/overview/overview';

interface AccountPageProps {
    readonly searchParams: Promise<
        Readonly<Record<string, string | string[] | undefined>>
    >;
}

export default async function AccountPage({ searchParams }: AccountPageProps) {
    const returnTo = askedPlace((await searchParams)[RETURN_PARAMETER]);

    function show(known: KnownCustomer) {
        return returnTo === AccountPlace.Dashboard ? (
            <Overview {...known} />
        ) : (
            redirect(returnAddress(returnTo))
        );
    }

    return (
        <SignedIn address={returnAddress(returnTo)} returnTo={returnTo}>
            {show}
        </SignedIn>
    );
}
