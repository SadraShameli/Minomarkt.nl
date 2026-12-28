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
import {
    type KnownCustomer,
    SignedIn,
} from '~/features/account/frame/signed-in';
import { whenSignedIn } from '~/features/account/server/own';
import { Parameter } from '~/lib/parameters';
import { HandOver } from '~/lib/query/hand-over';
import { queryKeys } from '~/lib/query/query-keys';
import { readAddresses } from '~/server/shop';

export async function generateMetadata(): Promise<Metadata> {
    const t = await getTranslations('account.frame');
    return { title: t('tabs.addresses') };
}

const ADDRESS = accountAddress(AccountSection.Addresses);
const KEPT_PARAMETERS = [Parameter.Add, Parameter.Edit] as const;

async function OwnAddresses({
    account: { customerId, points },
    reading,
    settings,
}: KnownCustomer & {
    readonly reading: ReturnType<typeof readAddresses>;
}) {
    const answer = await reading;

    return isProblem(answer) ? (
        <AccountOutOfReach address={ADDRESS} />
    ) : (
        <HandOver
            answers={[{ answer, queryKey: queryKeys.addresses(customerId) }]}
        >
            <AddressBook
                hasSearch={settings.services.addressSearch}
                owner={customerId}
                showsPoints={points !== null}
            />
        </HandOver>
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
    const reading = whenSignedIn(readAddresses);

    return (
        <SignedIn
            address={sameAddress(asked)}
            returnTo={AccountPlace.Addresses}
        >
            {(known) => <OwnAddresses {...known} reading={reading} />}
        </SignedIn>
    );
}
