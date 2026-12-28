'use client';

import type { Id } from '@minomarkt/shared/shapes/basics';
import type { Term } from '@minomarkt/shared/shapes/choices';
import { AllergenConsent } from '@minomarkt/shared/values/people';
import { useQuery } from '@tanstack/react-query';
import { useLocale } from 'next-intl';

import { AccountListFault } from '~/features/account/frame/faults';
import {
    accountAddress,
    AccountSection,
} from '~/features/account/frame/sections';
import { ownAccount } from '~/features/account/queries';
import { ownAllergens } from '~/features/menu/visitor-query';
import { useAskedAgain } from '~/lib/query/handed-over';

import { AllergenSettings } from './allergen-settings';
import { PreferencesForm } from './preferences-form';

interface PreferencesPartsProps {
    readonly allergens: readonly Term[];
    readonly isNewsletterOn: boolean;
    readonly owner: Id;
    readonly slotMinutes: number;
}

export function PreferencesParts({
    allergens,
    isNewsletterOn,
    owner,
    slotMinutes,
}: PreferencesPartsProps) {
    const { data: account } = useQuery({
        ...ownAccount(owner),
        ...useAskedAgain(),
    });
    const { data: own } = useQuery(ownAllergens(owner, useLocale()));
    if (account === undefined || own === undefined) {
        return (
            <AccountListFault
                address={accountAddress(AccountSection.Preferences)}
            />
        );
    }

    return (
        <>
            {allergens.length > 0 && (
                <AllergenSettings
                    allergens={allergens}
                    customerId={owner}
                    key={String(own.consent === AllergenConsent.ToAsk)}
                    own={own}
                />
            )}
            <PreferencesForm
                account={account}
                isNewsletterOn={isNewsletterOn}
                slotMinutes={slotMinutes}
            />
        </>
    );
}
