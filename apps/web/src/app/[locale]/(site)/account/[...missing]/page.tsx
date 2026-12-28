import {
    accountAddress,
    AccountSection,
} from '~/features/account/frame/sections';
import { SignedIn } from '~/features/account/frame/signed-in';
import { Overview } from '~/features/account/overview/overview';
import { readShownOverview } from '~/features/account/overview/read-overview';
import { whenSignedIn } from '~/features/account/server/own';

export default function MissingAccountPage() {
    const reading = whenSignedIn(readShownOverview);

    return (
        <SignedIn address={accountAddress(AccountSection.Overview)}>
            {(known) => (
                <Overview
                    {...known}
                    isInsteadOfMissingPage
                    reading={reading}
                />
            )}
        </SignedIn>
    );
}
