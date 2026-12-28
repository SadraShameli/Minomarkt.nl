import { isProblem } from '@minomarkt/shared/shapes/answers';
import { AccountPlace } from '@minomarkt/shared/values/people';
import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import type { SearchParams } from 'nuqs/server';

import { AddressBook } from '~/features/account/addresses/address-book';
import { AccountOutOfReach } from '~/features/account/frame/faults';
import {
    accountAddress,
    AccountSection,
} from '~/features/account/frame/sections';
import { SignedIn } from '~/features/account/frame/signed-in';
import { whenSignedIn } from '~/features/account/server/own';
import { Parameter } from '~/lib/parameters';
import { readCustomerWithAddresses } from '~/server/shop';

export async function generateMetadata(): Promise<Metadata> {
    const t = await getTranslations('account.frame');
    return { title: t('tabs.addresses') };
}

const ADDRESS = accountAddress(AccountSection.Addresses);
const KEPT_PARAMETERS = [Parameter.Add, Parameter.Edit] as const;

async function OwnAddresses({
    asked,
    hasSearch,
    reading,
    showsPoints,
}: {
    readonly asked: SearchParams;
    readonly hasSearch: boolean;
    readonly reading: ReturnType<typeof readCustomerWithAddresses>;
    readonly showsPoints: boolean;
}) {
    const answer = await reading;

    return isProblem(answer) ? (
        <AccountOutOfReach address={ADDRESS} />
    ) : (
        <AddressBook
            asked={asked}
            customer={answer.customer}
            hasSearch={hasSearch}
            showsPoints={showsPoints}
        />
    );
}

function sameAddress(asked: SearchParams): string {
    const parameters = new URLSearchParams(
        KEPT_PARAMETERS.flatMap((name) => {
            const value = asked[name];
            return typeof value === 'string' ? [[name, value]] : [];
        }),
    ).toString();
    return parameters === '' ? ADDRESS : `${ADDRESS}?${parameters}`;
}

export default async function AddressesPage({
    searchParams,
}: PageProps<'/[locale]/account/adres'>) {
    const asked = await searchParams;
    const reading = whenSignedIn(readCustomerWithAddresses);

    return (
        <SignedIn
            address={sameAddress(asked)}
            returnTo={AccountPlace.Addresses}
        >
            {({ account, settings }) => (
                <OwnAddresses
                    asked={asked}
                    hasSearch={settings.services.addressSearch}
                    reading={reading}
                    showsPoints={account.points !== null}
                />
            )}
        </SignedIn>
    );
}
