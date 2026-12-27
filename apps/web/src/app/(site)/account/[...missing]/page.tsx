import {
    accountAddress,
    AccountSection,
} from '~/features/account/frame/sections';
import { SignedIn } from '~/features/account/frame/signed-in';
import { Overview } from '~/features/account/overview/overview';
import { startOwnLists } from '~/features/account/server/own-lists';

export default function MissingAccountPage() {
    const lists = startOwnLists();

    return (
        <SignedIn address={accountAddress(AccountSection.Overview)}>
            {(known) => (
                <Overview {...known} isInsteadOfMissingPage lists={lists} />
            )}
        </SignedIn>
    );
}
