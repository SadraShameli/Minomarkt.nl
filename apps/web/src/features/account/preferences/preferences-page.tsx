import type { Account } from '@minomarkt/shared/shapes/account';
import type { Term } from '@minomarkt/shared/shapes/choices';
import type { OwnAllergens } from '@minomarkt/shared/shapes/own-dishes';
import { AllergenConsent } from '@minomarkt/shared/values/people';

import { Panel, PanelTone } from '~/components/page/panels';
import { PartMessages } from '~/components/part-messages';
import { PARTS } from '~/features/account/account-part';
import { AccountFrame } from '~/features/account/frame/account-frame';
import { AccountSection } from '~/features/account/frame/sections';
import { SignOutOnPhone } from '~/features/account/frame/sign-out-on-phone';

import { AllergenSettings } from './allergen-settings';
import { PreferencesForm } from './preferences-form';

interface PreferencesPageProps {
    readonly account: Account;
    readonly allergens: readonly Term[];
    readonly isNewsletterOn: boolean;
    readonly own: OwnAllergens;
    readonly slotMinutes: number;
}

export function PreferencesPage({
    account,
    allergens,
    isNewsletterOn,
    own,
    slotMinutes,
}: PreferencesPageProps) {
    const { customerId, messages, pickupTime, pickupTimes, points } = account;

    return (
        <AccountFrame
            section={AccountSection.Preferences}
            showsPoints={points !== null}
        >
            <Panel tone={PanelTone.Light}>
                <div className={PARTS} key={customerId}>
                    <PartMessages parts={['account']}>
                        {allergens.length > 0 && (
                            <AllergenSettings
                                allergens={allergens}
                                customerId={customerId}
                                key={String(
                                    own.consent === AllergenConsent.ToAsk,
                                )}
                                own={own}
                            />
                        )}
                        <PreferencesForm
                            account={{
                                customerId,
                                messages,
                                pickupTime,
                                pickupTimes,
                            }}
                            isNewsletterOn={isNewsletterOn}
                            slotMinutes={slotMinutes}
                        />
                    </PartMessages>
                </div>
                <SignOutOnPhone />
            </Panel>
        </AccountFrame>
    );
}
