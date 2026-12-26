import {
    accountAddress,
    AccountSection,
} from '~/features/account/frame/sections';
import { SignedIn } from '~/features/account/frame/signed-in';
import { Overview } from '~/features/account/overview/overview';

export default function MissingAccountPage() {
    return (
        <SignedIn address={accountAddress(AccountSection.Overview)}>
            {(known) => <Overview {...known} isInsteadOfMissingPage />}
        </SignedIn>
    );
}
