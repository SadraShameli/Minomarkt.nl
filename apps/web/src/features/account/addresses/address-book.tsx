import type { Id } from '@minomarkt/shared/shapes/basics';

import {
    DrawingShadow,
    NamedDrawing,
} from '~/components/drawings/named-drawing';
import { DrawingName } from '~/components/drawings/names';
import { Panel, PanelTone } from '~/components/page/panels';
import { PartMessages } from '~/components/part-messages';
import { AccountFrame } from '~/features/account/frame/account-frame';
import { AccountSection } from '~/features/account/frame/sections';
import { SignOutOnPhone } from '~/features/account/frame/sign-out-on-phone';

import { AddressList } from './address-list';

interface AddressBookProps {
    readonly hasSearch: boolean;
    readonly owner: Id;
    readonly showsPoints: boolean;
}

export function AddressBook({
    hasSearch,
    owner,
    showsPoints,
}: AddressBookProps) {
    return (
        <AccountFrame
            section={AccountSection.Addresses}
            showsPoints={showsPoints}
        >
            <Panel tone={PanelTone.Light}>
                <PartMessages parts={['account', 'signIn']}>
                    <AddressList
                        hasSearch={hasSearch}
                        owner={owner}
                        picture={
                            <NamedDrawing
                                className="[&_svg]:h-auto [&_svg]:w-full"
                                name={DrawingName.Envelope}
                                shadow={DrawingShadow.Large}
                            />
                        }
                    >
                        <SignOutOnPhone />
                    </AddressList>
                </PartMessages>
            </Panel>
        </AccountFrame>
    );
}
