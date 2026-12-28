import { isProblem } from '@minomarkt/shared/shapes/answers';
import { AccountPlace } from '@minomarkt/shared/values/people';
import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';

import { DetailsPage } from '~/features/account/details/details-page';
import { AccountOutOfReach } from '~/features/account/frame/faults';
import {
    accountAddress,
    AccountSection,
} from '~/features/account/frame/sections';
import {
    type KnownCustomer,
    SignedIn,
} from '~/features/account/frame/signed-in';
import { whenSignedIn } from '~/features/account/server/own';
import { HandOver } from '~/lib/query/hand-over';
import { queryKeys } from '~/lib/query/query-keys';
import { readAddresses } from '~/server/shop';

export async function generateMetadata(): Promise<Metadata> {
    const t = await getTranslations('account.frame');
    return { title: t('tabs.details') };
}

const ADDRESS = accountAddress(AccountSection.Details);

async function OwnDetails({
    account,
    reading,
    settings,
}: KnownCustomer & {
    readonly reading: ReturnType<typeof readAddresses>;
}) {
    const known = await reading;
    if (isProblem(known)) {
        return <AccountOutOfReach address={ADDRESS} />;
    }

    const { customerId, points } = account;

    return (
        <HandOver
            answers={[
                { answer: account, queryKey: queryKeys.account(customerId) },
                { answer: known, queryKey: queryKeys.addresses(customerId) },
            ]}
        >
            <DetailsPage
                hasSearch={settings.services.addressSearch}
                isGoogleOn={settings.google.customerClientId !== ''}
                owner={customerId}
                showsPoints={points !== null}
            />
        </HandOver>
    );
}

export default function DetailsRoute() {
    const reading = whenSignedIn(readAddresses);

    return (
        <SignedIn address={ADDRESS} returnTo={AccountPlace.Details}>
            {(known) => <OwnDetails {...known} reading={reading} />}
        </SignedIn>
    );
}
