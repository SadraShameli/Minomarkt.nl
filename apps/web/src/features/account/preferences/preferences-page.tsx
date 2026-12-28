import type { Id } from '@minomarkt/shared/shapes/basics';
import type { Term } from '@minomarkt/shared/shapes/choices';

import { ChosenWords } from '~/components/chosen-words';
import { Panel, PanelTone } from '~/components/page/panels';
import { PARTS } from '~/features/account/account-part';
import { AccountFrame } from '~/features/account/frame/account-frame';
import { AccountSection } from '~/features/account/frame/sections';
import { SignOutOnPhone } from '~/features/account/frame/sign-out-on-phone';

import { PreferencesParts } from './preferences-parts';

interface PreferencesPageProps {
    readonly allergens: readonly Term[];
    readonly isNewsletterOn: boolean;
    readonly owner: Id;
    readonly showsPoints: boolean;
    readonly slotMinutes: number;
}

export function PreferencesPage({
    showsPoints,
    ...parts
}: PreferencesPageProps) {
    return (
        <AccountFrame
            section={AccountSection.Preferences}
            showsPoints={showsPoints}
        >
            <Panel tone={PanelTone.Light}>
                <div className={PARTS} key={parts.owner}>
                    <ChosenWords 
                        account={['allergens', 'frame', 'preferences']}
                    >
                        <PreferencesParts {...parts} />
                    </ChosenWords>
                </div>
                <SignOutOnPhone />
            </Panel>
        </AccountFrame>
    );
}
