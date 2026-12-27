import type { Account } from '@minomarkt/shared/shapes/account';
import type { MedusaAddress } from '@minomarkt/shared/shapes/addresses';

import { Panel, PanelTone } from '~/components/page/panels';
import { PartMessages } from '~/components/part-messages';
import { AccountFrame } from '~/features/account/frame/account-frame';
import { AccountSection } from '~/features/account/frame/sections';
import { SignOutOnPhone } from '~/features/account/frame/sign-out-on-phone';
import { OwnData } from '~/features/account/privacy/own-data';

import { DetailsForm } from './details-form';
import { GoogleConnection } from './google-connection';
import { PasswordForm } from './password-form';

interface DetailsPageProps {
    readonly account: Account;
    readonly address: MedusaAddress | null;
    readonly hasSearch: boolean;
    readonly isGoogleOn: boolean;
}

export function DetailsPage({
    account,
    address,
    hasSearch,
    isGoogleOn,
}: DetailsPageProps) {
    const { customerId, email, googleConnected, hasPassword, points } = account;

    return (
        <AccountFrame
            section={AccountSection.Details}
            showsPoints={points !== null}
        >
            <Panel tone={PanelTone.Light}>
                <div className="grid gap-[26px] desktop:gap-14">
                    <PartMessages parts={['account', 'signIn']}>
                        {(isGoogleOn || googleConnected) && (
                            <GoogleConnection
                                customerId={customerId}
                                googleConnected={googleConnected}
                            />
                        )}
                        <DetailsForm
                            account={account}
                            address={address}
                            hasSearch={hasSearch}
                            key={`${customerId}:${email}`}
                        />
                        <PasswordForm
                            customerId={customerId}
                            email={email}
                            hasPassword={hasPassword}
                        />
                        <OwnData customerId={customerId} />
                    </PartMessages>
                </div>
                <SignOutOnPhone />
            </Panel>
        </AccountFrame>
    );
}
