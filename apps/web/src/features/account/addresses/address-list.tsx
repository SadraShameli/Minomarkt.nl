'use client';

import type { MedusaAddress } from '@minomarkt/shared/shapes/addresses';
import type { Id } from '@minomarkt/shared/shapes/basics';
import { useQuery } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { useSearchParams } from 'next/navigation';
import type { ReactNode } from 'react';

import { EntranceEffect } from '~/components/motion/effects';
import { Enter } from '~/components/motion/enter';
import { SplitTitle } from '~/components/motion/split-title';
import { ButtonLink } from '~/components/page/button-link';
import { PART_TEXT, PART_TITLE } from '~/features/account/account-part';
import {
    ACCOUNT_HEADING,
    ACCOUNT_TEXT,
} from '~/features/account/frame/account-looks';
import { AccountListFault } from '~/features/account/frame/faults';
import { ownAddresses } from '~/features/account/queries';
import { Parameter } from '~/lib/parameters';
import { useAskedAgain } from '~/lib/query/handed-over';
import { useLoadedAhead } from '~/lib/use-idle';
import { cn } from '~/lib/utils';

import { AddressCard } from './address-card';
import { AddressForm } from './on-demand';
import { FocusOpenedTitle } from './opened-title';
import { loadForm, OpeningLink } from './opening-link';
import { ADDRESSES } from './use-address-change';

const TITLE_ID = 'addresses-title';
const NEW_ADDRESS = `${ADDRESSES}?${Parameter.Add}=1`;
const FOCUSED = 'scroll-mt-below-97-112 outline-none';

function NoAddresses({ picture }: { readonly picture: ReactNode }) {
    const t = useTranslations('account.addresses');

    return (
        <div className="grid items-center gap-5 desktop:grid-cols-2 desktop:gap-10">
            <div>
                <SplitTitle
                    className={cn(ACCOUNT_HEADING, FOCUSED)}
                    id={TITLE_ID}
                    tabIndex={-1}
                >
                    {t('empty')}
                </SplitTitle>
                <Enter
                    className={ACCOUNT_TEXT}
                    effect={EntranceEffect.Rise}
                    render={<p />}
                >
                    {t('why')}
                </Enter>
                <Enter
                    effect={EntranceEffect.Rise}
                    render={
                        <ButtonLink
                            as={OpeningLink}
                            className="mt-5 w-full desktop:mt-8 desktop:w-auto"
                            href={NEW_ADDRESS}
                            variant="dark"
                        />
                    }
                >
                    {t('add')}
                </Enter>
            </div>
            <Enter
                className="w-[min(60%,220px)] justify-self-center desktop:w-[min(100%,480px)] desktop:justify-self-start"
                effect={EntranceEffect.Rise}
            >
                {picture}
            </Enter>
        </div>
    );
}

function Addresses({
    addresses,
    owner,
}: {
    readonly addresses: readonly MedusaAddress[];
    readonly owner: Id;
}) {
    const t = useTranslations('account.addresses');

    return (
        <>
            <div className="mb-4 grid gap-4 desktop:mb-8 desktop:flex desktop:items-center desktop:justify-between desktop:gap-6">
                <div>
                    <SplitTitle
                        className={cn(PART_TITLE, FOCUSED)}
                        id={TITLE_ID}
                        tabIndex={-1}
                    >
                        {t('title')}
                    </SplitTitle>
                    <Enter
                        className={PART_TEXT}
                        effect={EntranceEffect.Rise}
                        render={<p />}
                    >
                        {t('why')}
                    </Enter>
                </div>
                <Enter
                    effect={EntranceEffect.Rise}
                    render={
                        <ButtonLink
                            as={OpeningLink}
                            href={NEW_ADDRESS}
                            variant="dark"
                        />
                    }
                >
                    {t('add')}
                </Enter>
            </div>
            <ul className="grid gap-[11px] desktop:grid-cols-2 desktop:gap-5">
                {addresses
                    .toSorted((one, other) => one.id.localeCompare(other.id))
                    .map((address) => (
                        <AddressCard
                            address={address}
                            isOnly={addresses.length === 1}
                            key={address.id}
                            owner={owner}
                            titleId={TITLE_ID}
                        />
                    ))}
            </ul>
        </>
    );
}

interface AddressListProps {
    readonly children: ReactNode;
    readonly hasSearch: boolean;
    readonly owner: Id;
    readonly picture: ReactNode;
}

export function AddressList({
    children,
    hasSearch,
    owner,
    picture,
}: AddressListProps) {
    const asked = useSearchParams();
    const { data } = useQuery({ ...ownAddresses(owner), ...useAskedAgain() });
    useLoadedAhead(loadForm);
    if (data === undefined) {
        return <AccountListFault address={ADDRESSES} />;
    }
    const { addresses } = data;
    const edited =
        addresses.find(({ id }) => id === asked.get(Parameter.Edit)) ?? null;
    if (edited !== null || asked.has(Parameter.Add)) {
        return (
            <AddressForm
                address={edited}
                hasSearch={hasSearch}
                key={edited?.id ?? 'new'}
                owner={owner}
            />
        );
    }
    const isEmpty = addresses.length === 0;

    return (
        <>
            {isEmpty ? (
                <NoAddresses key="none" picture={picture} />
            ) : (
                <Addresses addresses={addresses} key="some" owner={owner} />
            )}
            <FocusOpenedTitle key={String(isEmpty)} titleId={TITLE_ID} />
            {children}
        </>
    );
}
