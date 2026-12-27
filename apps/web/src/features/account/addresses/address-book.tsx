import type { MedusaCustomer } from '@minomarkt/shared/shapes/addresses';

import { DrawingName } from '~/components/drawings/names';
import { EntranceEffect } from '~/components/motion/effects';
import { Enter } from '~/components/motion/enter';
import { SplitTitle } from '~/components/motion/split-title';
import { ButtonLink } from '~/components/page/button-link';
import { Panel, PanelTone } from '~/components/page/panels';
import { PART_TEXT, PART_TITLE } from '~/features/account/account-part';
import {
    AccountDrawing,
    DrawingShadow,
} from '~/features/account/frame/account-drawing';
import {
    ACCOUNT_HEADING,
    ACCOUNT_TEXT,
    AccountFrame,
} from '~/features/account/frame/account-frame';
import {
    accountAddress,
    AccountSection,
} from '~/features/account/frame/sections';
import { SignOutOnPhone } from '~/features/account/frame/sign-out';
import { cn } from '~/lib/utils';

import { AddressCard } from './address-card';
import { AddressForm } from './address-form';
import { FocusOpenedTitle, OpeningLink } from './opened-title';

const TITLE_ID = 'addresses-title';
const WHY = 'Bewaar meerdere adressen om sneller af te rekenen.';
const NEW_ADDRESS = `${accountAddress(AccountSection.Addresses)}?add=1`;
const FOCUSED = 'scroll-mt-below-97-112 outline-none';

type SearchParams = Readonly<Record<string, string | string[] | undefined>>;

interface AddressBookProps {
    readonly asked: SearchParams;
    readonly customer: MedusaCustomer;
    readonly hasSearch: boolean;
    readonly showsPoints: boolean;
}

function NoAddresses() {
    return (
        <div className="grid items-center gap-5 desktop:grid-cols-2 desktop:gap-10">
            <div>
                <SplitTitle
                    className={cn(ACCOUNT_HEADING, FOCUSED)}
                    id={TITLE_ID}
                    tabIndex={-1}
                >
                    Nog geen adressen
                </SplitTitle>
                <Enter
                    className={ACCOUNT_TEXT}
                    effect={EntranceEffect.Rise}
                    render={<p />}
                >
                    {WHY}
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
                    Nieuw adres
                </Enter>
            </div>
            <Enter
                className="w-[min(60%,220px)] justify-self-center desktop:w-[min(100%,480px)] desktop:justify-self-start"
                effect={EntranceEffect.Rise}
            >
                <AccountDrawing
                    className="[&_svg]:h-auto [&_svg]:w-full"
                    name={DrawingName.Envelope}
                    shadow={DrawingShadow.Large}
                />
            </Enter>
        </div>
    );
}

function Addresses({
    askedToRemove,
    customer: { addresses, id: owner },
}: {
    readonly askedToRemove: string | null;
    readonly customer: MedusaCustomer;
}) {
    return (
        <>
            <div className="mb-4 grid gap-4 desktop:mb-8 desktop:flex desktop:items-center desktop:justify-between desktop:gap-6">
                <div>
                    <SplitTitle
                        className={cn(PART_TITLE, FOCUSED)}
                        id={TITLE_ID}
                        tabIndex={-1}
                    >
                        Mijn adressen
                    </SplitTitle>
                    <Enter
                        className={PART_TEXT}
                        effect={EntranceEffect.Rise}
                        render={<p />}
                    >
                        {WHY}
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
                    Nieuw adres
                </Enter>
            </div>
            <ul className="grid gap-[11px] desktop:grid-cols-2 desktop:gap-5">
                {addresses
                    .toSorted((one, other) => (one.id < other.id ? -1 : 1))
                    .map((address) => (
                        <AddressCard
                            address={address}
                            isAskedToRemove={address.id === askedToRemove}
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

export function AddressBook({
    asked,
    customer,
    hasSearch,
    showsPoints,
}: AddressBookProps) {
    const { addresses, id: owner } = customer;
    const edited = addresses.find(({ id }) => id === asked.edit) ?? null;
    const hasForm = edited !== null || asked.add !== undefined;
    const askedToRemove =
        typeof asked.delete === 'string' ? asked.delete : null;
    const overview =
        addresses.length === 0 ? (
            <NoAddresses key="none" />
        ) : (
            <Addresses
                askedToRemove={askedToRemove}
                customer={customer}
                key="some"
            />
        );

    return (
        <AccountFrame
            section={AccountSection.Addresses}
            showsPoints={showsPoints}
        >
            <Panel tone={PanelTone.Light}>
                {hasForm ? (
                    <AddressForm
                        address={edited}
                        hasSearch={hasSearch}
                        key={edited?.id ?? 'new'}
                        owner={owner}
                    />
                ) : (
                    <>
                        {overview}
                        <FocusOpenedTitle
                            key={String(addresses.length === 0)}
                            titleId={TITLE_ID}
                        />
                        <SignOutOnPhone />
                    </>
                )}
            </Panel>
        </AccountFrame>
    );
}
