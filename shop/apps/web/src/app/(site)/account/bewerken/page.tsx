import { isProblem } from '@minomarkt/shared/shapes/answers';
import { AccountPlace } from '@minomarkt/shared/shapes/sign-in';
import type { Metadata } from 'next';

import { DetailsPage } from '~/features/account/details/details-page';
import { AccountOutOfReach } from '~/features/account/frame/out-of-reach';
import {
    accountAddress,
    AccountSection,
} from '~/features/account/frame/sections';
import {
    type KnownCustomer,
    SignedIn,
} from '~/features/account/frame/signed-in';
import { readAddresses } from '~/server/shop';

export const metadata: Metadata = { title: 'Accountdetails' };

const ADDRESS = accountAddress(AccountSection.Details);

async function OwnDetails({ account, settings }: KnownCustomer) {
    const known = await readAddresses();
    if (isProblem(known)) {
        return <AccountOutOfReach address={ADDRESS} />;
    }

    return (
        <DetailsPage
            account={account}
            address={
                known.addresses.find(
                    ({ is_default_shipping: isDefault }) => isDefault,
                ) ?? null
            }
            hasSearch={settings.services.addressSearch}
            isGoogleOn={settings.google.customerClientId !== ''}
        />
    );
}

export default function DetailsRoute() {
    return (
        <SignedIn address={ADDRESS} returnTo={AccountPlace.Details}>
            {(known) => <OwnDetails {...known} />}
        </SignedIn>
    );
}
