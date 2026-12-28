'use client';

import type { Id } from '@minomarkt/shared/shapes/basics';
import { useQuery } from '@tanstack/react-query';

import { AccountListFault } from '~/features/account/frame/faults';
import {
    accountAddress,
    AccountSection,
} from '~/features/account/frame/sections';
import { OwnData } from '~/features/account/privacy/own-data';
import { ownAccount, ownAddresses } from '~/features/account/queries';
import { useAskedAgain } from '~/lib/query/handed-over';

import { DetailsForm } from './details-form';
import { GoogleConnection } from './google-connection';
import { PasswordForm } from './password-form';

interface DetailsPartsProps {
    readonly hasSearch: boolean;
    readonly isGoogleOn: boolean;
    readonly owner: Id;
}

export function DetailsParts({
    hasSearch,
    isGoogleOn,
    owner,
}: DetailsPartsProps) {
    const askedAgain = useAskedAgain();
    const { data: account } = useQuery({ ...ownAccount(owner), ...askedAgain });
    const { data: known } = useQuery({
        ...ownAddresses(owner),
        ...askedAgain,
    });
    if (account === undefined || known === undefined) {
        return (
            <AccountListFault
                address={accountAddress(AccountSection.Details)}
            />
        );
    }
    const { email, googleConnected, hasPassword } = account;

    return (
        <>
            {(isGoogleOn || googleConnected) && (
                <GoogleConnection
                    customerId={owner}
                    googleConnected={googleConnected}
                />
            )}
            <DetailsForm
                account={account}
                address={
                    known.addresses.find(
                        ({ is_default_shipping: isDefault }) => isDefault,
                    ) ?? null
                }
                hasSearch={hasSearch}
                key={`${owner}:${email}`}
            />
            <PasswordForm
                customerId={owner}
                email={email}
                hasPassword={hasPassword}
            />
            <OwnData customerId={owner} />
        </>
    );
}
