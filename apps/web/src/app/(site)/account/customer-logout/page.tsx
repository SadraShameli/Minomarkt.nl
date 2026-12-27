import type { Metadata } from 'next';

import { PageTitle } from '~/components/page/page-title';
import { Panel, PanelTone } from '~/components/page/panels';
import { AccountPart, PartTitle } from '~/features/account/account-part';
import { AccountFrame } from '~/features/account/frame/account-frame';
import {
    accountAddress,
    AccountSection,
} from '~/features/account/frame/sections';
import { SignOut } from '~/features/account/frame/sign-out';
import { SignedIn } from '~/features/account/frame/signed-in';

export const metadata: Metadata = { title: 'Uitloggen' };

export default function OldSignOutPage() {
    return (
        <SignedIn address={accountAddress(AccountSection.Overview)}>
            {({ account }) => (
                <AccountFrame
                    opening={<PageTitle title="Uitloggen" />}
                    section={AccountSection.Overview}
                    showsPoints={account.points !== null}
                >
                    <Panel tone={PanelTone.Light}>
                        <AccountPart>
                            <PartTitle>Wil je uitloggen?</PartTitle>
                            <div>
                                <p className="mb-space-12-14">
                                    Je bent ingelogd als {account.email}.
                                </p>
                                <SignOut />
                            </div>
                        </AccountPart>
                    </Panel>
                </AccountFrame>
            )}
        </SignedIn>
    );
}
