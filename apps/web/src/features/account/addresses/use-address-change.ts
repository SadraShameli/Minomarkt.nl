'use client';

import type { Refusal } from '@minomarkt/shared/shapes/answers';
import type { Id, Received } from '@minomarkt/shared/shapes/basics';

import {
    accountAddress,
    AccountSection,
} from '~/features/account/frame/sections';
import { useOwnChange } from '~/features/account/use-own-change';
import { openHere } from '~/lib/i18n/open-here';
import { queryKeys } from '~/lib/query/query-keys';

interface AddressChange<Input> {
    readonly ask: (input: Input) => Promise<Received | Refusal>;
    readonly name: string;
    readonly onDone: () => void;
    readonly onRenewed?: () => void;
    readonly onSignedOut?: () => void;
    readonly owner: Id;
}

export function useAddressChange<Input>({
    owner,
    ...change
}: AddressChange<Input>) {
    return useOwnChange({
        ...change,
        owner,
        touches: [
            queryKeys.addresses(owner),
            queryKeys.accountOverviews(owner),
        ],
    });
}

export const ADDRESSES = accountAddress(AccountSection.Addresses);

export function openAddresses(): void {
    openHere(ADDRESSES);
}
