import type { MedusaCustomer } from '@minomarkt/shared/shapes/addresses';
import { useTranslations } from 'next-intl';
import type { SearchParams } from 'nuqs/server';

import {
    DrawingShadow,
    NamedDrawing,
} from '~/components/drawings/named-drawing';
import { DrawingName } from '~/components/drawings/names';
import { EntranceEffect } from '~/components/motion/effects';
import { Enter } from '~/components/motion/enter';
import { SplitTitle } from '~/components/motion/split-title';
import { ButtonLink } from '~/components/page/button-link';
import { Panel, PanelTone } from '~/components/page/panels';
import { PartMessages } from '~/components/part-messages';
import { PART_TEXT, PART_TITLE } from '~/features/account/account-part';
import {
    ACCOUNT_HEADING,
    ACCOUNT_TEXT,
    AccountFrame,
} from '~/features/account/frame/account-frame';
import {
    accountAddress,
    AccountSection,
} from '~/features/account/frame/sections';
import { SignOutOnPhone } from '~/features/account/frame/sign-out-on-phone';
import { Parameter } from '~/lib/parameters';
import { cn } from '~/lib/utils';

import { AddressCard } from './address-card';
import { AddressForm } from './on-demand';
import { FocusOpenedTitle } from './opened-title';
import { OpeningLink } from './opening-link';

const TITLE_ID = 'addresses-title';
const NEW_ADDRESS = `${accountAddress(AccountSection.Addresses)}?${Parameter.Add}=1`;
const FOCUSED = 'scroll-mt-below-97-112 outline-none';

interface AddressBookProps {
    readonly asked: SearchParams;
    readonly customer: MedusaCustomer;
    readonly hasSearch: boolean;
    readonly showsPoints: boolean;
}

function NoAddresses() {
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
                <NamedDrawing
                    className="[&_svg]:h-auto [&_svg]:w-full"
                    name={DrawingName.Envelope}
                    shadow={DrawingShadow.Large}
                />
            </Enter>
        </div>
    );
}

function Addresses({
    customer: { addresses, id: owner },
}: Pick<AddressBookProps, 'customer'>) {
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

export function AddressBook({
    asked,
    customer,
    hasSearch,
    showsPoints,
}: AddressBookProps) {
    const { addresses, id: owner } = customer;
    const edited =
        addresses.find(({ id }) => id === asked[Parameter.Edit]) ?? null;
    const hasForm = edited !== null || asked[Parameter.Add] !== undefined;
    const overview =
        addresses.length === 0 ? (
            <NoAddresses key="none" />
        ) : (
            <Addresses customer={customer} key="some" />
        );

    return (
        <AccountFrame
            section={AccountSection.Addresses}
            showsPoints={showsPoints}
        >
            <Panel tone={PanelTone.Light}>
                <PartMessages parts={['account', 'signIn']}>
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
                </PartMessages>
            </Panel>
        </AccountFrame>
    );
}
