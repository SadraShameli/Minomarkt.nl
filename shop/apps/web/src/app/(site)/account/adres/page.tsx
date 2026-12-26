import { isProblem } from '@minomarkt/shared/shapes/answers';
import { AccountPlace } from '@minomarkt/shared/shapes/sign-in';
import type { Metadata } from 'next';

import { DrawingName } from '~/components/drawings';
import { Panel, PanelTone } from '~/components/page/panels';
import { AddressBook } from '~/features/account/addresses/address-book';
import {
    ADDRESS_BOOK,
    askedForm,
    formAddress,
    type OpenForm,
} from '~/features/account/addresses/address-place';
import { EmptyPicture } from '~/features/account/frame/account-empty';
import { AccountFrame } from '~/features/account/frame/account-frame';
import { AccountOutOfReach } from '~/features/account/frame/out-of-reach';
import { AccountSection } from '~/features/account/frame/sections';
import {
    type KnownCustomer,
    SignedIn,
} from '~/features/account/frame/signed-in';
import { readAddresses } from '~/server/shop';

export const metadata: Metadata = { title: 'Adressen' };

interface AddressesPageProps {
    readonly searchParams: Promise<
        Readonly<Record<string, string | string[] | undefined>>
    >;
}

async function OwnAddresses({
    account,
    startForm,
}: Pick<KnownCustomer, 'account'> & { readonly startForm: OpenForm | null }) {
    const answer = await readAddresses();

    return isProblem(answer) ? (
        <AccountOutOfReach address={ADDRESS_BOOK} />
    ) : (
        <AccountFrame
            section={AccountSection.Addresses}
            showsPoints={account.points !== null}
        >
            <Panel tone={PanelTone.Light}>
                <AddressBook
                    addresses={answer.addresses}
                    customerId={account.customerId}
                    emptyPicture={<EmptyPicture name={DrawingName.Envelope} />}
                    startForm={startForm}
                />
            </Panel>
        </AccountFrame>
    );
}

export default async function AddressesPage({
    searchParams,
}: AddressesPageProps) {
    const startForm = askedForm(await searchParams);

    return (
        <SignedIn
            address={startForm === null ? ADDRESS_BOOK : formAddress(startForm)}
            returnTo={AccountPlace.Addresses}
        >
            {({ account }) => (
                <OwnAddresses account={account} startForm={startForm} />
            )}
        </SignedIn>
    );
}
