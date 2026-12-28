'use client';

import type { MedusaAddress } from '@minomarkt/shared/shapes/addresses';
import type { Refusal } from '@minomarkt/shared/shapes/answers';
import type { Id, Received } from '@minomarkt/shared/shapes/basics';
import { useQueryClient } from '@tanstack/react-query';

import {
    accountAddress,
    AccountSection,
} from '~/features/account/frame/sections';
import { ownAddresses } from '~/features/account/queries';
import { useOwnChange } from '~/features/account/use-own-change';
import { openHere } from '~/lib/i18n/open-here';
import { queryKeys } from '~/lib/query/query-keys';

interface AddressChange<Input> {
    readonly ask: (input: Input) => Promise<Received | Refusal>;
    readonly changed?: (
        addresses: readonly MedusaAddress[],
    ) => MedusaAddress[];
    readonly name: string;
    readonly onDone: () => void;
    readonly onRenewed?: () => void;
    readonly onSignedOut?: () => void;
    readonly owner: Id;
}

export function useAddressChange<Input>({
    changed,
    onDone,
    owner,
    ...change
}: AddressChange<Input>) {
    const client = useQueryClient();

    return useOwnChange({
        ...change,
        isShownAtOnce: changed !== undefined,
        onDone: () => {
            if (changed) {
                client.setQueryData(
                    ownAddresses(owner).queryKey,
                    (kept) =>
                        kept && {
                            ...kept,
                            addresses: changed(kept.addresses),
                        },
                );
            }
            onDone();
        },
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
