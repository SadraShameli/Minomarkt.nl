import type { Id } from '@minomarkt/shared/shapes/basics';

import { ChosenWords } from '~/components/chosen-words';
import { Panel, PanelTone } from '~/components/page/panels';
import { AccountFrame } from '~/features/account/frame/account-frame';
import { AccountSection } from '~/features/account/frame/sections';
import { SignOutOnPhone } from '~/features/account/frame/sign-out-on-phone';

import { DetailsParts } from './details-parts';

interface DetailsPageProps {
    readonly hasSearch: boolean;
    readonly isGoogleOn: boolean;
    readonly owner: Id;
    readonly showsPoints: boolean;
}

export function DetailsPage({ showsPoints, ...parts }: DetailsPageProps) {
    return (
        <AccountFrame
            section={AccountSection.Details}
            showsPoints={showsPoints}
        >
            <Panel tone={PanelTone.Light}>
                <div className="grid gap-[26px] desktop:gap-14">
                    <ChosenWords 
                        account={['addresses', 'details', 'frame', 'ownData']}
                        signIn={['errors', 'newPassword']}
                    >
                        <DetailsParts {...parts} />
                    </ChosenWords>
                </div>
                <SignOutOnPhone />
            </Panel>
        </AccountFrame>
    );
}
